"""
The only module that needs a camera attached.

Everything that can be *wrong* about a height measurement lives in geometry.py
and estimator.py, which take numpy arrays and are tested without hardware. This
file just opens the ZED and hands over point clouds, so it deliberately contains
no arithmetic.

`pyzed` is imported lazily, inside `open()`. That keeps this module importable —
and the test suite runnable — on a machine with no ZED SDK installed, which is
every developer machine until someone installs 1.2 GB of CUDA.
"""

from __future__ import annotations

import os
from dataclasses import dataclass

import numpy as np

# Point cloud resolution requested from the SDK.
#
# ── Why this is not smaller ────────────────────────────────────────────────
# It was 640x360, which is ample at 2 m and falls apart at 3. Point density
# drops with the SQUARE of distance, and the estimator works by counting points
# in 2 cm slabs, so the far end of the standing zone is exactly where it runs
# out of evidence. Measured on a ZED 2i (2.1 mm lens, 101° across 640 px):
#
#   distance   head width      points in a 2 cm head slab
#   1.5 m      ~40 px          ~150
#   2.8 m      ~21 px          ~35        <- noise, and it showed
#
# At 2.8 m that produced swings of 142-216 cm on a 179 cm person, in both
# directions: too few points and the crown search either stops early or wanders
# into the background. 제주 visitors stand at ~2.7 m, so that is the case that
# has to work, not the easy one at 1.5 m.
#
# 1280x720 restores a 4x margin there. It costs frame time, but the budget is
# HEIGHT_FPS (12) rather than the camera's 30, and there is room.
MEASURE_WIDTH = int(os.environ.get("HEIGHT_MEASURE_WIDTH", "1280"))
MEASURE_HEIGHT = int(os.environ.get("HEIGHT_MEASURE_HEIGHT", "720"))

# Sensor mode. HD720 in service; the others are for accuracy tests
# (main.py --measure --resolution HD2K). A mode other than HD720 measures at its
# own native size unless HEIGHT_MEASURE_WIDTH/HEIGHT say otherwise, so the
# extra pixels actually reach the pose model and the point cloud.
CAMERA_RESOLUTIONS = {
    "HD720": (1280, 720),
    "HD1080": (1920, 1080),
    "HD2K": (2208, 1242),
}


def camera_resolution() -> str:
    name = os.environ.get("HEIGHT_CAMERA_RESOLUTION", "HD720").upper()
    if name not in CAMERA_RESOLUTIONS:
        raise ValueError(f"HEIGHT_CAMERA_RESOLUTION={name}: expected one of {', '.join(CAMERA_RESOLUTIONS)}")
    return name

# Nothing at a kiosk is a visitor beyond this, and cutting depth short keeps the
# cloud small and the stereo matcher honest.
MAX_DEPTH_M = 5.0


# Straight out of the lens, in COORDINATE_SYSTEM.IMAGE (x right, y down, z forward).
OPTICAL_AXIS = np.array([0.0, 0.0, 1.0])


class ZedUnavailable(RuntimeError):
    """The SDK is missing, or no camera answered."""


class RecordingEnded(ZedUnavailable):
    """A replayed .svo2 file has no more frames."""


@dataclass
class Frame:
    """One grab: a point cloud, and the gravity vector that went with it."""

    points: np.ndarray  # (H, W, 4) float32 XYZ + packed colour, straight from the SDK
    gravity: np.ndarray | None  # (3,) IMU acceleration, or None on a camera without one


class ZedCamera:
    def __init__(self, svo_path: str | None = None) -> None:
        # Replay a recording instead of opening the camera (main --measure --svo).
        # An SVO holds the raw stereo pair and the IMU, so depth is recomputed on
        # replay — the same recording can be measured under any DEPTH_MODE.
        self._svo_path = svo_path
        self._sl = None
        self._cam = None
        self._runtime = None
        self._mat = None
        self._resolution = None
        self._image = None

    def open(self) -> None:
        try:
            import pyzed.sl as sl  # noqa: PLC0415 — see the module docstring
        except ImportError as exc:  # pragma: no cover — needs a machine without the SDK
            raise ZedUnavailable(
                "pyzed is not installed. Install the ZED SDK, then run its "
                "get_python_api.py against this interpreter."
            ) from exc

        init = sl.InitParameters()
        resolution = camera_resolution()
        init.camera_resolution = getattr(sl.RESOLUTION, resolution)
        if self._svo_path:
            init.set_from_svo_file(self._svo_path)
            # Every frame, as fast as it can be measured — not the wall clock.
            init.svo_real_time_mode = False
        init.depth_mode = _depth_mode(sl)
        init.coordinate_units = sl.UNIT.METER
        # IMAGE is the SDK default, set explicitly because the front corridor
        # depends on it: +Z is the optical axis (see OPTICAL_AXIS).
        init.coordinate_system = sl.COORDINATE_SYSTEM.IMAGE
        init.depth_maximum_distance = MAX_DEPTH_M
        # The SDK logs to STDOUT, which is this process's protocol channel —
        # every "[ZED][INFO]" line arrives at the supervisor as an unparseable
        # message. Harmless as long as they stay on their own lines, and one
        # badly-timed flush from corrupting a result, so they are turned off
        # rather than tolerated. Real diagnostics go to stderr via `log`.
        init.sdk_verbose = 0

        cam = sl.Camera()
        status = cam.open(init)
        if status != sl.ERROR_CODE.SUCCESS:
            cam.close()  # release whatever the failed open set up
            raise ZedUnavailable(f"ZED open failed: {status}")

        self._sl = sl
        self._cam = cam
        self._runtime = sl.RuntimeParameters()
        self._mat = sl.Mat()
        # A replayed .svo2 has its own size, whatever HEIGHT_CAMERA_RESOLUTION says.
        if "HEIGHT_MEASURE_WIDTH" in os.environ or (resolution == "HD720" and not self._svo_path):
            self.measure_size = (MEASURE_WIDTH, MEASURE_HEIGHT)
        else:
            native = self._native_resolution()
            self.measure_size = (native.width, native.height)
        self._resolution = sl.Resolution(*self.measure_size)
        self._image = sl.Mat()

    def grab(self) -> Frame | None:
        """Next frame, or None if the camera had nothing ready."""
        sl, cam = self._sl, self._cam
        if sl is None or cam is None:
            raise ZedUnavailable("grab() before open()")

        status = cam.grab(self._runtime)
        if status == getattr(sl.ERROR_CODE, "END_OF_SVOFILE_REACHED", None):
            raise RecordingEnded("end of the recording")
        if status != sl.ERROR_CODE.SUCCESS:
            return None

        cam.retrieve_measure(self._mat, sl.MEASURE.XYZ, sl.MEM.CPU, self._resolution)
        return Frame(points=self._mat.get_data(), gravity=self._gravity())

    def preview(self, width: int, height: int) -> np.ndarray:
        """The LEFT lens image of the last grab, downscaled, as (H, W, 3) RGB uint8.

        For the pose model only (body.py), held in memory and never stored.
        Must be called after grab(), on the same frame the point cloud came from
        — the two are registered pixel for pixel.
        """
        sl = self._sl
        self._cam.retrieve_image(self._image, sl.VIEW.LEFT, sl.MEM.CPU, sl.Resolution(width, height))
        bgra = self._image.get_data()
        return np.ascontiguousarray(bgra[:, :, 2::-1])

    def intrinsics(self) -> tuple[float, float, float, float, int, int]:
        """(fx, fy, cx, cy, width, height) of the left lens at the point-cloud resolution."""
        info = self._cam.get_camera_information()
        config = getattr(info, "camera_configuration", info)
        left = config.calibration_parameters.left_cam
        res = self._native_resolution()
        w, h = self.measure_size
        sx, sy = w / res.width, h / res.height
        return left.fx * sx, left.fy * sy, left.cx * sx, left.cy * sy, w, h

    def _native_resolution(self):
        """The sensor mode's size (a recording's own, when replaying an .svo2)."""
        info = self._cam.get_camera_information()
        config = getattr(info, "camera_configuration", info)
        return getattr(config, "resolution", None) or info.camera_resolution

    def _gravity(self) -> np.ndarray | None:
        """IMU acceleration, which at rest is the gravity vector.

        Used ONLY to sanity-check a fitted floor plane (a wall fits just as well
        as a floor, and only gravity can tell them apart). The ZED 2i has an
        IMU; older ZEDs do not, and this returns None for them rather than
        failing — see `plane_is_plausible_floor`.
        """
        sl, cam = self._sl, self._cam
        try:
            data = sl.SensorsData()
            if cam.get_sensors_data(data, sl.TIME_REFERENCE.IMAGE) != sl.ERROR_CODE.SUCCESS:
                return None
            accel = data.get_imu_data().get_linear_acceleration()
            vector = np.asarray(accel, dtype=float)
            return vector if np.isfinite(vector).all() else None
        except Exception:  # pragma: no cover — SDK/model variation, never fatal
            return None

    def start_recording(self, path: str) -> None:
        """Record the raw stereo stream (+ IMU) to an .svo2 file until close().

        Manual test tool ONLY (main --measure --record). An SVO is video of
        whoever stands in front of the camera; the service path never records.
        """
        sl = self._sl
        params = sl.RecordingParameters(path, sl.SVO_COMPRESSION_MODE.H265)
        status = self._cam.enable_recording(params)
        if status != sl.ERROR_CODE.SUCCESS:
            raise ZedUnavailable(f"could not start recording to {path}: {status}")

    def close(self) -> None:
        if self._cam is not None:
            self._cam.close()
            self._cam = None


def _depth_mode(sl):
    """Pick a classical (non-neural) depth mode, whichever this SDK calls it.

    Deliberately NOT the NEURAL modes. They are more accurate, and they are also
    an AI model: first run builds a TensorRT engine for the specific GPU, which
    takes minutes, and every run afterwards costs hundreds of MB of VRAM. This
    estimator counts points in horizontal slabs; it does not need the extra
    fidelity, and a kiosk cannot afford a multi-minute first boot.

    The enum has been reorganised across SDK majors, so the preference is
    resolved by name with a fallback rather than hard-coded.
    """
    # Override: HEIGHT_DEPTH_MODE=NEURAL gives cleaner silhouette edges (so
    # better widths) at the cost described above — a slow first start.
    wanted = os.environ.get("HEIGHT_DEPTH_MODE", "").upper()
    if wanted and getattr(sl.DEPTH_MODE, wanted, None) is not None:
        return getattr(sl.DEPTH_MODE, wanted)
    for name in ("ULTRA", "QUALITY", "PERFORMANCE"):
        mode = getattr(sl.DEPTH_MODE, name, None)
        if mode is not None:
            return mode
    raise ZedUnavailable("No classical depth mode available in this ZED SDK")
