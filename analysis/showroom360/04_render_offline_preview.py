"""
Offline reference render of the showroom360 angular-wedge viewer, replicating the exact same
geometry/alpha logic as src/showroom360/panelGeometry.ts + Showroom360Viewer.tsx, so the seams can
be inspected without a browser. This is NOT the production renderer -- it's a verification tool.
"""
import numpy as np
from PIL import Image

SRC_DIR = r"c:\Users\pc\Desktop\shopping_web\public\showroom360\panels"
VERTICAL_HALF_DEG = 30.0

PANELS = [
    # id, image, yawStart, yawLeftCoreBoundary, yawCoreRightBoundary, yawEnd, leftOverlapPx, rightOverlapPx, pixelWidth, leftSeamAngle, rightSeamAngle
    ("front",  "front.png",  -50.468, -24.540,  24.540,  59.430,  651.6, 857.9, 2752, -45.634, 57.065),
    ("right",  "right.png",   24.540,  59.430,  95.285, 132.980,  908.7, 935.5, 2752,  57.065, 108.702),
    ("rear",   "rear.png",    95.285, 132.980, 166.670, 203.480,  973.1, 926.0, 2752, 108.702, 172.909),
    ("bridge", "bridge.png", 166.670, 203.480, 227.413, 275.606,  937.8, 1208.3, 2752, 172.909, 256.002),
    ("left",   "left.png",   227.413, 275.606, 309.532, 335.460, 1231.8, 661.2, 2752, 256.002, 314.366),
]

def hermite_knots_and_tangents(p):
    pid, _img, yawStart, yLCB, yCRB, yawEnd, leftOv, rightOv, W, *_ = p
    coreEndPx = W - rightOv
    knotsX = [0.0, leftOv, coreEndPx, float(W)]
    knotsY = [yawStart, yLCB, yCRB, yawEnd]
    secants = [(knotsY[i + 1] - knotsY[i]) / (knotsX[i + 1] - knotsX[i]) for i in range(3)]
    def tangent(i):
        if i == 0:
            return secants[0]
        if i == 3:
            return secants[2]
        d0, d1 = secants[i - 1], secants[i]
        return 0.0 if d0 * d1 <= 0 else (d0 + d1) / 2
    tangents = [tangent(i) for i in range(4)]
    return knotsX, knotsY, tangents

def yaw_for_pixel_x(px, knotsX, knotsY, tangents):
    seg = 0
    while seg < 2 and px > knotsX[seg + 1]:
        seg += 1
    h = knotsX[seg + 1] - knotsX[seg]
    t = (px - knotsX[seg]) / h if h > 0 else 0
    t2, t3 = t * t, t * t * t
    h00 = 2 * t3 - 3 * t2 + 1
    h10 = t3 - 2 * t2 + t
    h01 = -2 * t3 + 3 * t2
    h11 = t3 - t2
    return h00 * knotsY[seg] + h10 * h * tangents[seg] + h01 * knotsY[seg + 1] + h11 * h * tangents[seg + 1]

def pixel_x_for_yaw(yaw, p):
    # the spline is monotonic in x but not analytically invertible -- binary search on the forward
    # map, same spline as src/showroom360/panelGeometry.ts's angleForPixelX
    knotsX, knotsY, tangents = hermite_knots_and_tangents(p)
    lo, hi = knotsX[0], knotsX[-1]
    for _ in range(40):
        mid = (lo + hi) / 2
        if yaw_for_pixel_x(mid, knotsX, knotsY, tangents) < yaw:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2

FEATHER_DEG = 2.0

# Draw order = list order in PANELS (front, right, rear, bridge, left). A symmetric fade on BOTH
# sides of every seam looked clean in a quick crop review but was a real bug: sequential alpha
# compositing (src*a + dst*(1-a)) onto an empty/black canvas means that wherever BOTH panels have
# alpha<1 at once, the darkened first layer blends with black instead of a clean two-layer mix,
# producing a dim/black line at the exact seam center (user-reported as "black lines, somewhat
# overlapped"). Fix: the panel drawn earlier at a seam must stay fully opaque (no fade at all) right
# through the feather zone; only the later one fades in on top of it. Matches EDGE_MODE in
# src/showroom360/panelGeometry.ts.
EDGE_MODE = {
    "front":  ("opaque", "opaque"),
    "right":  ("fadeIn", "opaque"),
    "rear":   ("fadeIn", "opaque"),
    "bridge": ("fadeIn", "opaque"),
    "left":   ("fadeIn", "fadeOut"),
}

def alpha_for_yaw(pid, yaw, leftSeam, rightSeam):
    left_mode, right_mode = EDGE_MODE[pid]
    a = 1.0
    d_left = yaw - leftSeam
    if left_mode == "fadeIn" and d_left < FEATHER_DEG:
        a = min(a, min(1.0, max(0.0, (d_left + FEATHER_DEG) / (2 * FEATHER_DEG))))
    if right_mode == "fadeOut":
        d_right = rightSeam - yaw
        if d_right < FEATHER_DEG:
            a = min(a, min(1.0, max(0.0, (d_right + FEATHER_DEG) / (2 * FEATHER_DEG))))
    return a

print("loading images...")
images = {}
for pid, img, *_ in PANELS:
    im = Image.open(f"{SRC_DIR}\\{img}").convert("RGB")
    images[pid] = np.asarray(im)  # H, W, 3
    print(pid, images[pid].shape)

OUT_W = 4600
OUT_H = 1200
YAW_MIN, YAW_MAX = -51.0, 336.0
PITCH_MIN, PITCH_MAX = -VERTICAL_HALF_DEG, VERTICAL_HALF_DEG

canvas = np.zeros((OUT_H, OUT_W, 3), dtype=np.float64)

yaws = np.linspace(YAW_MIN, YAW_MAX, OUT_W)
pitches = np.linspace(PITCH_MAX, PITCH_MIN, OUT_H)  # row0 = top = +pitch

# precompute row -> source pixel-y fraction (linear, shared across all panels)
row_v = (PITCH_MAX - pitches) / (PITCH_MAX - PITCH_MIN)  # 0 at top .. 1 at bottom

for col, yaw in enumerate(yaws):
    for p in PANELS:
        pid, img, yawStart, yLCB, yCRB, yawEnd, leftOv, rightOv, W, leftSeam, rightSeam = p
        # Each panel's own yaw numbering only spans its declared [yawStart, yawEnd]; the single
        # linear axis this script scans (-51..336) doesn't itself wrap, but the real 3D scene does
        # (sin/cos place FRONT's -45.6deg vertex at the exact same point as LEFT's 314.4deg vertex).
        # Re-test with +-360 before giving up, so this offline check matches what the camera actually
        # sees, not an artifact of this script's flat angle axis.
        yaw_adj = yaw
        if yaw_adj > yawEnd:
            yaw_adj -= 360
        elif yaw_adj < yawStart:
            yaw_adj += 360
        if yaw_adj < yawStart or yaw_adj > yawEnd:
            continue
        px = pixel_x_for_yaw(yaw_adj, p)
        alpha = alpha_for_yaw(pid, yaw_adj, leftSeam, rightSeam)
        if alpha <= 0:
            continue
        src = images[pid]
        H, Wimg = src.shape[0], src.shape[1]
        src_x = int(np.clip(px, 0, Wimg - 1))
        src_rows = np.clip((row_v * (H - 1)).astype(int), 0, H - 1)
        col_pixels = src[src_rows, src_x, :].astype(np.float64)
        canvas[:, col, :] = col_pixels * alpha + canvas[:, col, :] * (1 - alpha)
    if col % 500 == 0:
        print("col", col, "/", OUT_W)

out = Image.fromarray(np.clip(canvas, 0, 255).astype(np.uint8))
out_path = r"c:\Users\pc\Desktop\shopping_web\.analysis-venv\preview_full.png"
out.save(out_path)
print("saved", out_path)

# seam crops: 400px each side of every boundary
def yaw_to_col(yaw):
    return int((yaw - YAW_MIN) / (YAW_MAX - YAW_MIN) * OUT_W)

boundaries = [
    ("front_right", 42.0),
    ("right_rear", 114.0),
    ("rear_bridge", 185.0),
    ("bridge_left", 251.5),
    ("left_front_wrap", 335.0),
]
for name, yaw in boundaries:
    c = yaw_to_col(yaw)
    lo, hi = max(0, c - 450), min(OUT_W, c + 450)
    crop = out.crop((lo, 0, hi, OUT_H))
    crop.save(rf"c:\Users\pc\Desktop\shopping_web\.analysis-venv\seam_{name}.png")
    print("saved seam crop", name)
