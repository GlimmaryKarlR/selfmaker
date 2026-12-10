import os
import csv
import numpy as np
import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d import Axes3D

# Define the exact path to your local zeros dataset
csv_path = "/Users/karlroesch/Desktop/karl/VSworking/RZ/first100000.csv"
blue_export_path = "/Users/karlroesch/Desktop/karl/VSworking/RZ/space4_blue_curve.csv"
red_export_path = "/Users/karlroesch/Desktop/karl/VSworking/RZ/space4_red_points.csv"

# Load the first 1000 Riemann zeros directly from your file
if os.path.exists(csv_path):
    try:
        gamma_all = np.loadtxt(csv_path, max_rows=1000)
        print(f"Successfully loaded {len(gamma_all)} zeros from {csv_path}")
    except Exception as e:
        print(f"Error loading CSV, falling back to array. Details: {e}")
        gamma_all = np.array([14.134725142, 21.022039639, 25.010857580, 30.424876126])
else:
    print(f"File not found at {csv_path}. Using standard Riemann zeros array.")
    gamma_all = np.array([14.134725142, 21.022039639, 25.010857580, 30.424876126])

# BLUE SET: first 1000 zeros build the 3D trajectory and the coherence filter.
# RED SET:  first 1000 zeros are marked as points on that same trajectory.
gamma_blue = gamma_all[:1000]
gamma_red = gamma_all[:1000]

# Sweep range: 4x the original limit so the trajectory keeps getting longer
# while the spacing between samples stays unchanged (200000 points over 4x range).
max_zero = np.max(gamma_red)
a = np.linspace(0, 4 * (max_zero + 10), 200000)

# Build the curve one zero at a time to avoid a 200000 x 10000 phase matrix.
# Main angle from gamma_blue[0]; the rest add fine ripples with radii that
# decay geometrically (1.5, 0.6, 0.24, ...), so the first few dominate.
R_major = 4.0
radial = np.full_like(a, R_major)
z = np.zeros_like(a)
log_F = np.zeros_like(a)

for i, g in enumerate(gamma_blue):
    phase = (np.pi * a) / g
    c = np.cos(phase)
    if i > 0:
        radius = 1.5 * (0.4 ** (i - 1))
        if radius >= 1e-15:  # smaller than float64 precision in the sum
            radial += radius * c
            z += radius * np.sin(phase)
    # Accumulate in log space: a direct product over 10000 terms underflows.
    with np.errstate(divide="ignore", invalid="ignore"):
        log_F += 2.0 * np.log(np.abs(c))

theta_main = (np.pi * a) / gamma_blue[0]
x = radial * np.cos(theta_main)
y = radial * np.sin(theta_main)
F_a = np.exp(log_F - np.max(log_F))  # normalized 0..1 for the 2D plot

# Resolve the indices of the 1000 red points (where 'a' equals each red zero)
red_indices = np.array([np.argmin(np.abs(a - zero_val)) for zero_val in gamma_red])

# ---------------------------------------------------------------------------
# EXPORT THE PLOTTED POINTS TO TWO SEPARATE CSVS (X, Y, Z only)
# ---------------------------------------------------------------------------
with open(blue_export_path, "w", newline="") as f:
    writer = csv.writer(f)
    writer.writerow(["X", "Y", "Z"])
    for i in range(len(a)):
        writer.writerow([
            f"{x[i]:.10f}", f"{y[i]:.10f}", f"{z[i]:.10f}"
        ])

with open(red_export_path, "w", newline="") as f:
    writer = csv.writer(f)
    writer.writerow(["X", "Y", "Z"])
    for idx in red_indices:
        writer.writerow([
            f"{x[idx]:.10f}", f"{y[idx]:.10f}", f"{z[idx]:.10f}"
        ])

print(f"Exported {len(a)} blue-curve points to:\n{blue_export_path}")
print(f"Exported {len(gamma_red)} red points to:\n{red_export_path}")

# Create the visualization plots
fig = plt.figure(figsize=(16, 7))

# Panel 1: 3D Torus Kronecker Winding
ax1 = fig.add_subplot(121, projection='3d')
ax1.plot(x, y, z, color='blue', alpha=0.3, lw=0.5, label="State Trajectory")

# 1000 markers: use a small point size so they don't overcrowd the line
for zero_val in gamma_red:
    idx = np.argmin(np.abs(a - zero_val))
    ax1.scatter(x[idx], y[idx], z[idx], color='red', s=4, zorder=5)

ax1.set_title(f"Projected Hilbert (blue: {len(gamma_blue)} zeros, red: {len(gamma_red)} zeros)")
ax1.set_xlabel("X-Axis")
ax1.set_ylabel("Y-Axis")
ax1.set_zlabel("Z-Axis")
ax1.view_init(elev=20, azim=55)

# Panel 2: The Coherence Filter F(a)
ax2 = fig.add_subplot(122)
ax2.plot(a, F_a, color='purple', lw=1.2, label=f'$F(a)$ (Product over {len(gamma_blue)} Zeros)')
ax2.set_title(f"Peaks $F(a)$\nCoherence over {len(gamma_blue)} Zeros")
ax2.set_xlabel("Coordinate Parameter $a$")
ax2.set_ylabel("Filter Transmission")
ax2.grid(True, alpha=0.3)
ax2.legend()

plt.tight_layout()
plt.show()
