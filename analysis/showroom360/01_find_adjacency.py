import cv2
import numpy as np
import itertools
import json
import sys

SRC_DIR = r"c:\Users\pc\Desktop\shopping_web\public\showroom360\source"
FILES = {
    "20": f"{SRC_DIR}\\raw-20.png",
    "21": f"{SRC_DIR}\\raw-21.png",
    "22": f"{SRC_DIR}\\raw-22.png",
    "23": f"{SRC_DIR}\\raw-23.png",
    "24": f"{SRC_DIR}\\raw-24.png",
}

sift = cv2.SIFT_create(nfeatures=4000)
bf = cv2.BFMatcher(cv2.NORM_L2)

data = {}
for k, path in FILES.items():
    img = cv2.imread(path, cv2.IMREAD_COLOR)
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    kp, des = sift.detectAndCompute(gray, None)
    data[k] = {"img": img, "gray": gray, "kp": kp, "des": des}
    print(f"{k}: {img.shape}, {len(kp)} keypoints", file=sys.stderr)

results = []
for a, b in itertools.permutations(FILES.keys(), 2):
    desA, desB = data[a]["des"], data[b]["des"]
    kpA, kpB = data[a]["kp"], data[b]["kp"]
    if desA is None or desB is None:
        continue
    matches = bf.knnMatch(desA, desB, k=2)
    good = []
    for m_n in matches:
        if len(m_n) != 2:
            continue
        m, n = m_n
        if m.distance < 0.75 * n.distance:
            good.append(m)

    if len(good) < 8:
        results.append({"a": a, "b": b, "good_matches": len(good), "inliers": 0, "H": None})
        continue

    ptsA = np.float32([kpA[m.queryIdx].pt for m in good]).reshape(-1, 1, 2)
    ptsB = np.float32([kpB[m.trainIdx].pt for m in good]).reshape(-1, 1, 2)
    H, mask = cv2.findHomography(ptsA, ptsB, cv2.RANSAC, 4.0)
    inliers = int(mask.sum()) if mask is not None else 0

    # average x-translation of inlier matches (rough indicator of horizontal shift direction)
    if mask is not None and inliers > 0:
        inlier_idx = mask.ravel().astype(bool)
        dx = (ptsB[inlier_idx, 0, 0] - ptsA[inlier_idx, 0, 0]).mean()
    else:
        dx = None

    results.append({
        "a": a, "b": b,
        "good_matches": len(good),
        "inliers": inliers,
        "inlier_ratio": round(inliers / len(good), 3) if good else 0,
        "mean_dx": float(dx) if dx is not None else None,
    })

results.sort(key=lambda r: -r["inliers"])
for r in results:
    print(json.dumps(r))
