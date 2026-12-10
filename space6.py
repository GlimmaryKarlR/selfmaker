import csv
import numpy as np
import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d import Axes3D

RZ = "/Users/karlroesch/Desktop/karl/VSworking/RZ"
blue_path = f"{RZ}/space4_blue_curve.csv"
red_path = f"{RZ}/space4_red_points.csv"
curves_path = f"{RZ}/space6_torus_boundary_curves.csv"
plot_path = f"{RZ}/space6_torus_bounds.png"

# ---------------------------------------------------------------------------
# Bounding torus inherited directly from the nested-torus construction:
#   radial = R + SUM(r_i cos(theta_i)),  z = SUM(r_i sin(theta_i))
# with R = 4.0 and r_i = 1.5 * 0.4^(i-1), so SUM(r_i) = 2.5.
# Therefore every generated Riemann point satisfies
#   (sqrt(X^2+Y^2) - R)^2 + Z^2 <= r^2
# ---------------------------------------------------------------------------
R = 4.0
r = float(np.sum(1.5 * 0.4 ** np.arange(200)))  # = 2.5

# Boundary curves:
#   meridian   - fix azimuth phi, sweep tube angle theta (cross-section circles)
#   equator    - fix tube angle theta, sweep azimuth phi
N_MERIDIANS = 48
N_THETA = 361
N_PHI = 721

curves = []  # (curve_id, type, angle, X, Y, Z)

for k in range(N_MERIDIANS):
    phi = 2 * np.pi * k / N_MERIDIANS
    for theta in np.linspace(0, 2 * np.pi, N_THETA):
        X = (R + r * np.cos(theta)) * np.cos(phi)
        Y = (R + r * np.cos(theta)) * np.sin(phi)
        Z = r * np.sin(theta)
        curves.append((f"meridian_{k:02d}", "meridian", theta, X, Y, Z))

for name, theta in [("outer_equator", 0.0), ("top", np.pi / 2),
                    ("inner_equator", np.pi), ("bottom", 3 * np.pi / 2)]:
    for phi in np.linspace(0, 2 * np.pi, N_PHI):
        X = (R + r * np.cos(theta)) * np.cos(phi)
        Y = (R + r * np.cos(theta)) * np.sin(phi)
        Z = r * np.sin(theta)
        curves.append((name, "equator", phi, X, Y, Z))

with open(curves_path, "w", newline="") as f:
    writer = csv.writer(f)
    writer.writerow(["Curve_ID", "Curve_Type", "Angle", "X", "Y", "Z"])
    for c in curves:
        writer.writerow([c[0], c[1], f"{c[2]:.10f}",
                         f"{c[3]:.10f}", f"{c[4]:.10f}", f"{c[5]:.10f}"])
print(f"Wrote {len(curves)} boundary-curve points to:\n{curves_path}")

# ---------------------------------------------------------------------------
# Verify that every Riemann-derived point falls inside the solid torus.
# ---------------------------------------------------------------------------
for name, path in [("blue", blue_path), ("red", red_path)]:
    pts = np.loadtxt(path, delimiter=",", skiprows=1)
    rho = np.hypot(pts[:, 0], pts[:, 1])
    dev = np.hypot(rho - R, pts[:, 2])
    inside = dev <= r + 1e-9
    print(f"{name}: {inside.sum()}/{len(pts)} points inside; "
          f"max deviation = {dev.max():.6f} (r = {r:.6f})")

# ---------------------------------------------------------------------------
# Graphic: boundary wireframe + the Riemann points it contains.
# ---------------------------------------------------------------------------
arr = np.array([[c[3], c[4], c[5]] for c in curves])
meridian_count = N_MERIDIANS * N_THETA

fig = plt.figure(figsize=(14, 11))
ax = fig.add_subplot(111, projection="3d")
ax.plot(arr[:meridian_count, 0], arr[:meridian_count, 1], arr[:meridian_count, 2],
        color="cyan", alpha=0.25, lw=0.5)
ax.plot(arr[meridian_count:, 0], arr[meridian_count:, 1], arr[meridian_count:, 2],
        color="black", alpha=0.9, lw=1.5)

blue = np.loadtxt(blue_path, delimiter=",", skiprows=1)
red = np.loadtxt(red_path, delimiter=",", skiprows=1)
ax.scatter(blue[::50, 0], blue[::50, 1], blue[::50, 2],
           color="blue", s=2, alpha=0.5, label="Riemann blue curve (every 50th)")
ax.scatter(red[:, 0], red[:, 1], red[:, 2],
           color="red", s=12, label="Riemann zeros")

ax.set_xlabel("X")
ax.set_ylabel("Y")
ax.set_zlabel("Z")
ax.set_title(f"Solid torus bound: R = {R:.1f}, r = {r:.1f}\n"
             f"cyan = meridian curves, black = characteristic circles")
ax.view_init(elev=20, azim=55)
ax.legend(loc="upper right")
plt.tight_layout()
fig.savefig(plot_path, dpi=150)
print(f"Saved graphic to:\n{plot_path}")
plt.show()
