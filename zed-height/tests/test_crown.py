"""
The crown (height) on an exactly ray-cast head, at camera heights from below
the chin to above the crown.

Field report 2026-12-14: a camera mounted HIGH reads visitors 2-3 cm short and
one mounted LOW reads them tall. These tests pin down why. With correct depth
the method has no camera-height trend at all; an error in the HEAD's depth
becomes Δh ≈ Δz · slope, whose sign follows the camera's position relative to
the crown.
"""

import numpy as np
import pytest

from body import UprightFrame, measure_person
from geometry import FloorFrame
from headscene import H, HEAD_TOP, INTRINSICS, W, head_scene

FORWARD = np.array([0.0, 0.0, 1.0])


def run(distance, camera_h, head_depth_error=0.0):
    xyz, mask, lm, offset = head_scene(distance, camera_h)
    if head_depth_error:
        # Every head/neck pixel read further along its own ray — a stereo bias
        # on the head that the floor beside the shoes does not share.
        head = mask & (np.arange(H)[:, None] < lm[11, 1])
        z = xyz[..., 2]
        xyz = xyz * np.where(head, (z + head_depth_error) / z, 1.0)[..., None]
    floor = FloorFrame(normal=np.array([0.0, -1.0, 0.0]), offset=offset)
    frame = UprightFrame(np.zeros((H, W, 3), np.uint8), xyz, 0, INTRINSICS)
    subject, why = measure_person(lm, mask, frame, floor, FORWARD, (0.8, 3.5), 0.5)
    assert subject is not None, why
    return subject


@pytest.mark.parametrize("distance", [1.5, 2.0, 2.7])
@pytest.mark.parametrize("camera_h", [0.9, 1.2, 1.5, 1.75, 2.0, 2.2])
def test_true_depth_has_no_camera_height_trend(distance, camera_h):
    assert run(distance, camera_h).height_m == pytest.approx(HEAD_TOP, abs=0.005)


def test_crown_slope_sign_follows_the_camera():
    assert run(2.5, 1.2).drawing["crownSlope"] > 0.15  # looking up
    assert abs(run(2.5, 1.75).drawing["crownSlope"]) < 0.02
    assert run(2.5, 2.2).drawing["crownSlope"] < -0.1  # looking down


def test_head_read_too_far_is_taller_from_below_and_shorter_from_above():
    low = run(2.5, 1.2, head_depth_error=0.10)
    high = run(2.5, 2.2, head_depth_error=0.10)
    assert low.height_m > HEAD_TOP + 0.015
    assert high.height_m < HEAD_TOP - 0.01
    # And the size is the slope times the depth error.
    for s in (low, high):
        assert s.height_m - HEAD_TOP == pytest.approx(0.10 * s.drawing["crownSlope"], abs=0.004)
