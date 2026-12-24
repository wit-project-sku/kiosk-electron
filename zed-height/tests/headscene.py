"""
An exactly ray-cast standing person for crown (height) tests.

test_body.scene() approximates every surface at the body's own depth plane,
which is fine for widths but not for the head: the crown estimate depends on
the camera looking UP or DOWN at a rounded skull, and a flat-topped cylinder
evaluated at one depth hides exactly that. Here every primitive is intersected
in true 3D, so the top of the head is 1.75 m whatever the camera height.

Primitives (camera at height `camera_h`, looking level along +z):
  torso  — vertical elliptic cylinder, 0 … 1.47 m
  neck   — vertical cylinder, 1.45 … 1.60 m, slightly behind the body axis
  head   — ellipsoid, top at 1.75 m, face 9.5 cm ahead of its centre
"""

import numpy as np

W, H = 1280, 720
F = 527.5
INTRINSICS = (F, F, W / 2, H / 2, W, H)

HEAD_TOP = 1.75
HEAD_SEMI = (0.075, 0.115, 0.095)  # half width, half height, half depth
HEAD_CENTRE_H = HEAD_TOP - HEAD_SEMI[1]
TORSO = (0.17, 0.11, 0.0, 1.47)  # half width, half depth, from, to
NECK = (0.055, 1.45, 1.60, 0.01)  # radius, from, to, behind the axis


def _ellipsoid(dx, dy, centre, semi):
    """Nearest z > 0 where the ray (dx, dy, 1)·z meets the ellipsoid, else nan."""
    cx, cy, cz = centre
    a, b, c = semi
    A = (dx / a) ** 2 + (dy / b) ** 2 + 1 / c**2
    B = -2 * (dx * cx / a**2 + dy * cy / b**2 + cz / c**2)
    C = (cx / a) ** 2 + (cy / b) ** 2 + (cz / c) ** 2 - 1
    disc = B**2 - 4 * A * C
    z = (-B - np.sqrt(np.where(disc >= 0, disc, np.nan))) / (2 * A)
    return np.where(disc >= 0, z, np.nan)


def _cylinder(dx, dy, cz, a, d, y_lo, y_hi):
    """Vertical elliptic cylinder around (0, ·, cz), camera-y between y_hi (top) and y_lo."""
    A = (dx / a) ** 2 + 1 / d**2
    B = -2 * cz / d**2
    C = (cz / d) ** 2 - 1
    disc = B**2 - 4 * A * C
    z = (-B - np.sqrt(np.where(disc >= 0, disc, np.nan))) / (2 * A)
    y = dy * z
    ok = (disc >= 0) & (y >= y_hi) & (y <= y_lo)
    return np.where(ok, z, np.nan)


def head_scene(distance=2.0, camera_h=1.2):
    """(xyz, mask, landmarks, floor_offset) for one person `distance` in front."""
    cols, rows = np.meshgrid(np.arange(W) + 0.5, np.arange(H) + 0.5)
    dx, dy = (cols - W / 2) / F, (rows - H / 2) / F
    y = lambda h: camera_h - h  # noqa: E731 — world height → camera y (down)

    parts = [
        _ellipsoid(dx, dy, (0.0, y(HEAD_CENTRE_H), distance), HEAD_SEMI),
        _cylinder(dx, dy, distance + NECK[3], NECK[0], NECK[0], y(NECK[1]), y(NECK[2])),
        _cylinder(dx, dy, distance, TORSO[0], TORSO[1], y(TORSO[2]), y(TORSO[3])),
    ]
    z = np.fmin.reduce(parts)
    xyz = np.stack([dx * z, dy * z, z], axis=-1)
    mask = np.isfinite(z)
    with np.errstate(divide="ignore"):
        z_floor = np.where(dy > 0, camera_h / dy, np.inf)
    ground = ~mask & (z_floor < 5.0)
    xyz[ground] = np.stack([dx * z_floor, dy * z_floor, z_floor], axis=-1)[ground]

    def px(x, height, depth):
        return [F * x / depth + W / 2, F * (camera_h - height) / depth + H / 2, 1.0]

    face = distance - HEAD_SEMI[2]
    lm = np.zeros((33, 3))
    lm[0] = px(0.0, 1.62, face - 0.02)  # nose tip
    lm[2], lm[5] = px(0.032, 1.655, face), px(-0.032, 1.655, face)  # eyes
    lm[7], lm[8] = px(0.072, 1.64, distance), px(-0.072, 1.64, distance)  # ears
    lm[9], lm[10] = px(0.025, 1.585, face), px(-0.025, 1.585, face)  # mouth
    lm[11], lm[12] = px(0.16, 1.43, distance), px(-0.16, 1.43, distance)  # shoulders
    lm[23], lm[24] = px(0.10, 0.92, distance), px(-0.10, 0.92, distance)  # hips
    lm[27], lm[28] = px(0.07, 0.08, distance), px(-0.07, 0.08, distance)  # ankles
    lm[29], lm[30] = px(0.07, 0.02, distance), px(-0.07, 0.02, distance)  # heels
    return xyz, mask, lm, camera_h
