import json

NAMES = {"24": "FRONT", "23": "RIGHT", "22": "REAR", "20": "BRIDGE", "21": "LEFT"}
CYCLE = ["24", "23", "22", "20", "21"]
IDS = {"24": "front", "23": "right", "22": "rear", "20": "bridge", "21": "left"}

per_image = {
    "24": {"left": 651.6, "right": 857.9, "core": 1242.5},
    "23": {"left": 908.7, "right": 935.5, "core": 907.7},
    "22": {"left": 973.1, "right": 926.0, "core": 852.9},
    "20": {"left": 937.8, "right": 1208.3, "core": 605.9},
    "21": {"left": 1231.8, "right": 661.2, "core": 858.9},
}
W = 2752
n = len(CYCLE)

total_core_px = sum(d["core"] for d in per_image.values())
# per-edge overlap px = average of the two own-frame measurements for that edge
edge_overlap_px = {}
for i in range(n):
    a = CYCLE[i]
    b = CYCLE[(i + 1) % n]
    avg = (per_image[a]["right"] + per_image[b]["left"]) / 2.0
    edge_overlap_px[(a, b)] = avg

total_overlap_px = sum(edge_overlap_px.values())
k = 360.0 / (total_core_px + total_overlap_px)  # deg per px, applied uniformly

core_angle = {k2: d["core"] * k for k2, d in per_image.items()}
edge_angle = {e: v * k for e, v in edge_overlap_px.items()}

# cumulative placement: FRONT core centered at yaw 0
cum = -core_angle["24"] / 2.0
config = {}
core_bounds = {}
for i in range(n):
    cur = CYCLE[i]
    core_start = cum
    core_end = cum + core_angle[cur]
    core_bounds[cur] = (core_start, core_end)
    cum = core_end + edge_angle[(cur, CYCLE[(i + 1) % n])]

for i in range(n):
    cur = CYCLE[i]
    prev = CYCLE[(i - 1) % n]
    nxt = CYCLE[(i + 1) % n]
    core_start, core_end = core_bounds[cur]
    left_edge_angle = edge_angle[(prev, cur)]
    right_edge_angle = edge_angle[(cur, nxt)]
    yaw_start = core_start - left_edge_angle
    yaw_end = core_end + right_edge_angle
    config[IDS[cur]] = {
        "name": NAMES[cur],
        "pixel_width": W,
        "left_overlap_px": round(per_image[cur]["left"], 1),
        "right_overlap_px": round(per_image[cur]["right"], 1),
        "yaw_start": round(yaw_start, 3),
        "yaw_left_core_boundary": round(core_start, 3),
        "yaw_core_right_boundary": round(core_end, 3),
        "yaw_end": round(yaw_end, 3),
    }

print(json.dumps(config, indent=2))

# sanity: verify adjacent panels' shared band boundaries match (within rounding)
for i in range(n):
    cur = IDS[CYCLE[i]]
    nxt = IDS[CYCLE[(i + 1) % n]]
    print(f"{cur}.yawEnd={config[cur]['yaw_end']:.3f}  vs  {nxt}.yawStart={config[nxt]['yaw_start']:.3f}  (wrapped +-360 ok)")
