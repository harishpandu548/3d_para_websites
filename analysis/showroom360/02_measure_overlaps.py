import cv2
import numpy as np
import json

SRC_DIR = r"c:\Users\pc\Desktop\shopping_web\public\showroom360\source"
NAMES = {"24": "FRONT", "23": "RIGHT", "22": "REAR", "20": "BRIDGE", "21": "LEFT"}
FILES = {k: f"{SRC_DIR}\\raw-{k}.png" for k in NAMES}
CYCLE = ["24", "23", "22", "20", "21"]

sift = cv2.SIFT_create(nfeatures=6000)
bf = cv2.BFMatcher(cv2.NORM_L2)

data = {}
for k, path in FILES.items():
    img = cv2.imread(path, cv2.IMREAD_COLOR)
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    kp, des = sift.detectAndCompute(gray, None)
    data[k] = {"img": img, "gray": gray, "kp": kp, "des": des}

n = len(CYCLE)
edge_info = {}
for i in range(n):
    a = CYCLE[i]
    b = CYCLE[(i + 1) % n]
    desA, desB = data[a]["des"], data[b]["des"]
    kpA, kpB = data[a]["kp"], data[b]["kp"]
    matches = bf.knnMatch(desA, desB, k=2)
    good = [m for m, n2 in matches if m.distance < 0.75 * n2.distance] if False else []
    for m_n in matches:
        if len(m_n) != 2:
            continue
        m, n2 = m_n
        if m.distance < 0.75 * n2.distance:
            good.append(m)
    ptsA = np.float32([kpA[m.queryIdx].pt for m in good]).reshape(-1, 1, 2)
    ptsB = np.float32([kpB[m.trainIdx].pt for m in good]).reshape(-1, 1, 2)
    H, mask = cv2.findHomography(ptsA, ptsB, cv2.RANSAC, 4.0)
    inliers = mask.ravel().astype(bool)
    ptsA_in = ptsA[inliers].reshape(-1, 2)
    ptsB_in = ptsB[inliers].reshape(-1, 2)
    edge_info[(a, b)] = {
        "overlap_in_A": (float(ptsA_in[:,0].min()), float(ptsA_in[:,0].max())),
        "overlap_in_B": (float(ptsB_in[:,0].min()), float(ptsB_in[:,0].max())),
        "n_inliers": int(inliers.sum()),
    }

W = 2752
# For each image, left-overlap = overlap with predecessor (in own coords), right-overlap = overlap with successor (in own coords)
report = {}
for i in range(n):
    cur = CYCLE[i]
    prev = CYCLE[(i - 1) % n]
    nxt = CYCLE[(i + 1) % n]
    right_overlap = edge_info[(cur, nxt)]["overlap_in_A"]  # cur->nxt, measured in cur's frame
    left_overlap = edge_info[(prev, cur)]["overlap_in_B"]  # prev->cur, measured in cur's frame
    right_w = right_overlap[1] - right_overlap[0]
    left_w = left_overlap[1] - left_overlap[0]
    core_w = W - right_w - left_w
    report[cur] = {
        "name": NAMES[cur],
        "left_overlap_px": [round(x,1) for x in left_overlap],
        "right_overlap_px": [round(x,1) for x in right_overlap],
        "left_overlap_width": round(left_w,1),
        "right_overlap_width": round(right_w,1),
        "core_width_px": round(core_w,1),
        "core_fraction_of_image": round(core_w / W, 3),
    }

total_core = sum(r["core_width_px"] for r in report.values())
total_overlap = sum(r["left_overlap_width"] for r in report.values())  # == sum of right too, roughly
print(json.dumps(report, indent=2))
print("total_core_px_sum:", total_core)
print("total_left_overlap_px_sum:", total_overlap)
print("naive_total_width_if_concatenated_minus_overlaps:", total_core)
