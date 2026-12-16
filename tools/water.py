"""Small tank preview using double density relaxation. Optional NumPy/SciPy."""
import json
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree


def constrain(points, radius):
    np.clip(points, [-3+radius, -2+radius, radius], [3-radius, 2-radius, 4-radius], out=points)
    center = np.array([.65, 0, .6])
    offset = points - center
    extent = np.array([.3, .8, .6]) + radius
    depth = extent - abs(offset)
    inside = np.where(depth.min(axis=1) > 0)[0]
    axis = depth[inside].argmin(axis=1)
    sign = np.where(offset[inside, axis] < 0, -1, 1)
    points[inside, axis] = center[axis] + sign * extent[axis]


def relax(points, spacing):
    h = 2 * spacing
    a, b = cKDTree(points).query_pairs(h, output_type="ndarray").T
    delta = points[a] - points[b]
    distance = np.maximum(np.linalg.norm(delta, axis=1), 1e-8)
    weight = 1 - distance / h
    density = np.zeros(len(points))
    near = np.zeros(len(points))
    for ids in (a, b):
        np.add.at(density, ids, weight**2)
        np.add.at(near, ids, weight**3)
    pressure = .035 * (density - 2.65)
    force = (pressure[a] + pressure[b]) * weight + .018 * (near[a] + near[b]) * weight**2
    shift = delta * (spacing * force / distance)[:, None]
    np.add.at(points, a, shift)
    np.add.at(points, b, -shift)


def simulate(job):
    spacing = job["spacing"]
    points = np.mgrid[-2.7:-1:spacing, -1.4:1.4:spacing, .21:3.2:spacing].reshape(3, -1).T.copy()
    velocity = np.zeros_like(points)
    dt = 1 / 96
    for _ in range(job["frames"]):
        yield points.round(5).tolist()
        for _ in range(4):
            previous = points.copy()
            velocity[:, 2] -= 9.81 * dt
            points += velocity * dt
            relax(points, spacing)
            constrain(points, spacing * .42)
            velocity = np.clip((points - previous) / dt, -9, 9) * .996


if __name__ == "__main__":
    config = json.loads(Path("job.json").read_text())
    Path("tracks.json").write_text(json.dumps(list(simulate(config)), allow_nan=False))
