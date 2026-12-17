import sys, glob
import numpy as np
sys.path.insert(0, '.')
from body import UprightFrame, measure_person, DEPTH_BAND_M, MIN_VISIBILITY
from geometry import FloorFrame
from zed import OPTICAL_AXIS

def med(a): return float(np.median(a)) if a.size else float('nan')

rows = []
for f in sorted(glob.glob(sys.argv[1] + '/*.npz')):
    d = np.load(f)
    floor = FloorFrame(normal=d['normal'], offset=float(d['offset']))
    fr = UprightFrame(d['rgb'], d['xyz'], int(d['rotate']), tuple(d['intrinsics']))
    for lm, mask in zip(d['lms'], d['masks']):
        s, why = measure_person(lm, mask, fr, floor, OPTICAL_AXIS, (0.8, 3.5), 0.5)
        if s is None:
            continue
        z = fr.xyz[..., 2]
        fin = np.isfinite(fr.xyz).all(axis=-1)
        body = mask & fin & (np.abs(z - np.median(z[mask & fin])) < DEPTH_BAND_M)
        hz0 = s.drawing['headZ']; k_ray = None
        # face band: eye row -> mouth row, between the eyes' outer extent
        eyes = [lm[i] for i in (2, 5) if lm[i, 2] >= MIN_VISIBILITY]
        mouth = [lm[i] for i in (9, 10) if lm[i, 2] >= MIN_VISIBILITY]
        zF = float('nan')
        if eyes and mouth:
            r0 = int(min(e[1] for e in eyes)); r1 = int(np.ceil(max(m[1] for m in mouth)))
            xs = [e[0] for e in eyes] + [m[0] for m in mouth]
            c0, c1 = int(min(xs)), int(np.ceil(max(xs)))
            zF = med(z[r0:r1 + 1, c0:c1 + 1][body[r0:r1 + 1, c0:c1 + 1]])
        ears = []
        for i in (7, 8):
            if lm[i, 2] >= MIN_VISIBILITY * 0.6:
                x, y = int(lm[i, 0]), int(lm[i, 1])
                p = z[max(0, y - 4):y + 5, max(0, x - 4):x + 5][body[max(0, y - 4):y + 5, max(0, x - 4):x + 5]]
                if p.size >= 10: ears.append(med(p))
        zE = med(np.array(ears)) if ears else float('nan')
        # exact sensitivity: dh/dz = (h_crown - d)/z_head ; h_crown = h + ground
        ground = s.drawing['floorCm'] / 100 if s.drawing['floorCm'] is not None else 0.0
        h_crown = s.height_m + ground
        k = (h_crown - floor.offset) / hz0
        rows.append(dict(grp=f.split('frame-')[1][:4], h=s.height_m * 100, dist=s.distance_m, k=k,
                         F=hz0 - 0.06, zF=zF, zE=zE, feet=s.drawing['floorCm'] is not None))
print(f"{len(rows)} measured people-frames from {len(glob.glob(sys.argv[1] + '/*.npz'))} files\n")
print("group  n   height  dist   k      F-face   ears-face  | Δh if head_z=face+6cm   Δh if head_z=ears")
for g in sorted(set(r['grp'] for r in rows)):
    R = [r for r in rows if r['grp'] == g]
    a = lambda key: np.array([r[key] for r in R], float)
    k = a('k'); F = a('F'); zF = a('zF'); zE = a('zE')
    dF = F - zF                       # how far the production region sits behind the face band
    dE = zE - zF                      # ears behind face band
    dh_face = (zF + 0.06 - (F + 0.06)) * k * 100     # replace F by face band, keep +6 cm
    dh_ears = (zE - (F + 0.06)) * k * 100            # head centre = ear depth
    print(f"{g}  {len(R):2d}  {np.median(a('h')):6.1f}  {np.nanmedian(a('dist')):4.2f}  {np.median(k):+.3f}  "
          f"{np.nanmedian(dF)*100:+5.1f} cm  {np.nanmedian(dE)*100:+5.1f} cm  | {np.nanmedian(dh_face):+5.2f} cm"
          f"              {np.nanmedian(dh_ears):+5.2f} cm   feet {sum(r['feet'] for r in R)}/{len(R)}")

k = np.array([r['k'] for r in rows]); h = np.array([r['h'] for r in rows])
dF = np.array([r['F'] - r['zF'] for r in rows]) * 100
ok = np.isfinite(dF)
q = lambda a: np.percentile(a, [10, 50, 90])
print(f"\nper-frame F-face (cm): p10/p50/p90 = {q(dF[ok]).round(1)}, MAD {np.median(np.abs(dF[ok]-np.median(dF[ok]))):.1f}")
print(f"per-frame height (cm): p10/p50/p90 = {q(h).round(1)}")
slope, icpt = np.polyfit(k, h, 1)
print(f"height vs k across all frames: slope {slope:+.1f} cm per unit k (k range {k.min():.2f}-{k.max():.2f}), r = {np.corrcoef(k, h)[0,1]:+.2f}")
