"""
Content-aware seam selection: for each of the 5 overlap bands, find the angular position within the
band where BOTH neighbouring images are visually "calm" (low local variance -- plain wall, shelf
divider, floor/ceiling line) rather than cutting through merchandise, mannequins or signage. This
replaces the earlier wide alpha-blend crossfade (which caused visible ghosting of duplicate
products -- confirmed in the live render) with a single, mostly-hard cut per edge, matching the
brief's "exclusive texture ownership" requirement (a simplified single-seam stand-in for full
OpenCV GraphCut, not full per-pixel dynamic programming, but still genuinely content-aware rather
than an arbitrary angular split).
"""
import numpy as np
from PIL import Image

SRC_DIR = r"c:\Users\pc\Desktop\shopping_web\public\showroom360\panels"

# id, image, yawStart, yawLeftCoreBoundary, yawCoreRightBoundary, yawEnd, leftOverlapPx, rightOverlapPx, pixelWidth
PANELS = {
    "front":  dict(image="front.png",  yawStart=-50.468, yLCB=-24.540, yCRB=24.540,  yawEnd=59.430,  leftOv=651.6,  rightOv=857.9,  W=2752),
    "right":  dict(image="right.png",  yawStart=24.540,  yLCB=59.430,  yCRB=95.285,  yawEnd=132.980, leftOv=908.7,  rightOv=935.5,  W=2752),
    "rear":   dict(image="rear.png",   yawStart=95.285,  yLCB=132.980, yCRB=166.670, yawEnd=203.480, leftOv=973.1,  rightOv=926.0,  W=2752),
    "bridge": dict(image="bridge.png", yawStart=166.670, yLCB=203.480, yCRB=227.413, yawEnd=275.606, leftOv=937.8,  rightOv=1208.3, W=2752),
    "left":   dict(image="left.png",   yawStart=227.413, yLCB=275.606, yCRB=309.532, yawEnd=335.460, leftOv=1231.8, rightOv=661.2,  W=2752),
}
CYCLE = ["front", "right", "rear", "bridge", "left"]

images = {}
for pid, p in PANELS.items():
    im = Image.open(f"{SRC_DIR}\\{p['image']}").convert("L")  # grayscale is enough for a complexity proxy
    images[pid] = np.asarray(im, dtype=np.float64)
    print(pid, images[pid].shape)

def pixel_x_in_right_zone(p, yaw):
    # maps a yaw within [yCRB, yawEnd] back to this panel's own pixel-x within its right-overlap zone
    t = (yaw - p["yCRB"]) / (p["yawEnd"] - p["yCRB"])
    core_end_px = p["W"] - p["rightOv"]
    return core_end_px + t * p["rightOv"]

def pixel_x_in_left_zone(p, yaw):
    # wrap: this panel's own yawStart/yLCB may be numbered on the other side of the 0/360 cut
    # (e.g. front is -50.47..-24.54 while the LEFT->FRONT edge's samples arrive as 309..335)
    if yaw > p["yLCB"] + 180:
        yaw -= 360
    elif yaw < p["yawStart"] - 180:
        yaw += 360
    t = (yaw - p["yawStart"]) / (p["yLCB"] - p["yawStart"])
    return t * p["leftOv"]

def column_complexity(img, x, half_win=15):
    H, W = img.shape
    x0 = max(0, int(x - half_win))
    x1 = min(W, int(x + half_win))
    if x1 <= x0:
        return 1e9
    strip = img[:, x0:x1]
    # local variance as a "busy-ness" proxy -- low variance = plain wall/shelf-gap/floor, high = detail
    return float(strip.var())

results = {}
n = len(CYCLE)
for i in range(n):
    pred = CYCLE[i]
    succ = CYCLE[(i + 1) % n]
    p_pred, p_succ = PANELS[pred], PANELS[succ]
    yaw_lo, yaw_hi = p_pred["yCRB"], p_pred["yawEnd"]  # == p_succ["yawStart"], p_succ["yLCB"]

    best_yaw, best_cost = None, 1e18
    samples = np.linspace(yaw_lo, yaw_hi, 60)[3:-3]  # keep away from the band's very edges
    costs = []
    for yaw in samples:
        x_pred = pixel_x_in_right_zone(p_pred, yaw)
        x_succ = pixel_x_in_left_zone(p_succ, yaw)
        c_pred = column_complexity(images[pred], x_pred)
        c_succ = column_complexity(images[succ], x_succ)
        cost = c_pred + c_succ
        costs.append((yaw, cost, c_pred, c_succ))
        if cost < best_cost:
            best_cost = cost
            best_yaw = yaw

    results[(pred, succ)] = best_yaw
    print(f"\n{pred} -> {succ}  band=[{yaw_lo:.2f},{yaw_hi:.2f}]  chosen seam yaw={best_yaw:.3f}  cost={best_cost:.1f}")
    for yaw, cost, cp, cs in costs:
        marker = " <== chosen" if yaw == best_yaw else ""
        print(f"    yaw={yaw:7.3f}  cost={cost:9.1f}  (pred={cp:8.1f} succ={cs:8.1f}){marker}")

print("\nSEAM ANGLES:")
for k, v in results.items():
    print(k, round(v, 3))

# visual verification: crop a vertical strip around the chosen seam column in both images
color_images = {pid: Image.open(f"{SRC_DIR}\\{p['image']}").convert("RGB") for pid, p in PANELS.items()}
out_dir = r"c:\Users\pc\Desktop\shopping_web\.analysis-venv\seam_choice_crops"
import os
os.makedirs(out_dir, exist_ok=True)
for (pred, succ), yaw in results.items():
    p_pred, p_succ = PANELS[pred], PANELS[succ]
    x_pred = pixel_x_in_right_zone(p_pred, yaw)
    yaw_for_succ = yaw - 360 if yaw > p_succ["yLCB"] + 180 else yaw
    x_succ = pixel_x_in_left_zone(p_succ, yaw)
    H = images[pred].shape[0]
    half = 220
    crop_pred = color_images[pred].crop((max(0,int(x_pred-half)), 0, int(x_pred+half), H))
    crop_succ = color_images[succ].crop((max(0,int(x_succ-half)), 0, int(x_succ+half), H))
    joined = Image.new('RGB', (crop_pred.width + crop_succ.width + 20, H), (255,0,0))
    joined.paste(crop_pred, (0,0))
    joined.paste(crop_succ, (crop_pred.width+20,0))
    joined.save(f"{out_dir}/{pred}_{succ}_seam.png")
    print(f"saved crop for {pred}->{succ} at x_pred={x_pred:.0f} x_succ={x_succ:.0f}")
