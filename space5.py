import csv
import numpy as np
import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d import Axes3D

RZ = "/Users/karlroesch/Desktop/karl/VSworking/RZ"
all_path = f"{RZ}/all.csv"
blue_path = f"{RZ}/space4_blue_curve.csv"
out_path = f"{RZ}/space5_lorenz_points.csv"
plot_path = f"{RZ}/space5_lorenz_plot.png"

# ---------------------------------------------------------------------------
# Lorenz-63 system (chaotic, bounded). Parameters from the classic regime.
# ---------------------------------------------------------------------------
SIGMA = 10.0
RHO = 28.0
BETA = 8.0 / 3.0
DT = 0.002          # integration step (one CSV point per step)
N_REF = 120000      # reference run used to calibrate the coordinate scaling
N_NEW = 200000      # new variable points generated after the 200,000 blue ones


def step(x, y, z, dt=DT):
    """One classical RK4 step of the Lorenz-63 system."""
    k1x = SIGMA * (y - x)
    k1y = x * (RHO - z) - y
    k1z = x * y - BETA * z

    x2, y2, z2 = x + 0.5 * dt * k1x, y + 0.5 * dt * k1y, z + 0.5 * dt * k1z
    k2x = SIGMA * (y2 - x2)
    k2y = x2 * (RHO - z2) - y2
    k2z = x2 * y2 - BETA * z2

    x3, y3, z3 = x + 0.5 * dt * k2x, y + 0.5 * dt * k2y, z + 0.5 * dt * k2z
    k3x = SIGMA * (y3 - x3)
    k3y = x3 * (RHO - z3) - y3
    k3z = x3 * y3 - BETA * z3

    x4, y4, z4 = x + dt * k3x, y + dt * k3y, z + dt * k3z
    k4x = SIGMA * (y4 - x4)
    k4y = x4 * (RHO - z4) - y4
    k4z = x4 * y4 - BETA * z4

    return (
        x + (dt / 6.0) * (k1x + 2 * k2x + 2 * k3x + k4x),
        y + (dt / 6.0) * (k1y + 2 * k2y + 2 * k3y + k4y),
        z + (dt / 6.0) * (k1z + 2 * k2z + 2 * k3z + k4z),
    )


# ---------------------------------------------------------------------------
# Empirical bounds from all.csv: (t, x, y) are the modeled 3D coordinates.
# ---------------------------------------------------------------------------
data = np.loadtxt(all_path, delimiter=",", skiprows=1, usecols=(0, 1, 2))
lo = data.min(axis=0)
hi = data.max(axis=0)
print("all.csv bounds (t, x, y):")
print("  min:", np.round(lo, 6))
print("  max:", np.round(hi, 6))

# ---------------------------------------------------------------------------
# Calibrate a reference Lorenz trajectory to those bounds.
# ---------------------------------------------------------------------------
x, y, z = 1.0, 1.0, 1.0
for _ in range(10000):  # discard transient
    x, y, z = step(x, y, z)

ref = np.empty((N_REF, 3))
for i in range(N_REF):
    x, y, z = step(x, y, z)
    ref[i] = (x, y, z)

ref_lo_raw = ref.min(axis=0)
ref_hi_raw = ref.max(axis=0)
# Pad by 10% so chaotic excursions beyond the sampled reference run still
# map inside the empirical bounds.
pad = 0.10 * (ref_hi_raw - ref_lo_raw)
ref_lo = ref_lo_raw - pad
ref_hi = ref_hi_raw + pad
print("Lorenz reference ranges (with 10% pad):")
print("  min:", np.round(ref_lo, 6))
print("  max:", np.round(ref_hi, 6))


def to_data(s):
    return lo + ((np.asarray(s) - ref_lo) / (ref_hi - ref_lo)) * (hi - lo)


def to_lorenz(p):
    return ref_lo + ((np.asarray(p) - lo) / (hi - lo)) * (ref_hi - ref_lo)


# ---------------------------------------------------------------------------
# Start the new trajectory at the last point of the 200,000-point blue curve.
# ---------------------------------------------------------------------------
blue = np.loadtxt(blue_path, delimiter=",", skiprows=1)
last = blue[-1]
x, y, z = np.clip(to_lorenz(last), ref_lo, ref_hi)
print("last blue point:", np.round(last, 6))
print("mapped initial Lorenz state:", np.round((x, y, z), 6))

points = np.empty((N_NEW, 3))
points[0] = to_data((x, y, z))
for i in range(1, N_NEW):
    x, y, z = step(x, y, z)
    points[i] = to_data((x, y, z))

with open(out_path, "w", newline="") as f:
    writer = csv.writer(f)
    writer.writerow(["X", "Y", "Z"])
    for p in points:
        writer.writerow([f"{v:.10f}" for v in p])

print(f"Exported {N_NEW} Lorenz-style points to:\n{out_path}")
print("generated min:", np.round(points.min(axis=0), 6))
print("generated max:", np.round(points.max(axis=0), 6))

# ---------------------------------------------------------------------------
# Graphic: the full 3D Lorenz continuation, with the connection point marked.
# ---------------------------------------------------------------------------
fig = plt.figure(figsize=(12, 10))
ax = fig.add_subplot(111, projection="3d")
ax.plot(points[:, 0], points[:, 1], points[:, 2],
        color="blue", alpha=0.5, lw=0.3)
ax.scatter([points[0, 0]], [points[0, 1]], [points[0, 2]],
           color="red", s=80, zorder=5, label="Start = blue point 200,000")
ax.set_xlabel("X")
ax.set_ylabel("Y")
ax.set_zlabel("Z")
ax.set_title(f"Lorenz-style continuation ({N_NEW:,} points)\nbounded by all.csv ranges")
ax.view_init(elev=20, azim=60)
ax.legend(loc="upper right")
plt.tight_layout()
fig.savefig(plot_path, dpi=150)
print(f"Saved graphic to:\n{plot_path}")
plt.show()
