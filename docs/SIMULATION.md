# Simulation style · API 1

Select simulation for an experiment or opt in to a single mixed-scene shot with mode set to simulation. The renderer imports only the requested scene factories. A mixed timeline keeps the experimental state separate from the disc solver and the 3D kitchen. Existing profiles and presets need no edits. No external textures, paid calls or new runtime packages are needed.

## Authoring

Start with styles/simulation/starter.json. The director accepts a simulation object in a beat. A recognized kind selects these models and triggers the shared preflight. Existing bodies-based simulation requests retain the disc solver. Put headline, kicker, notes and custom elements in the beat's scene. In a native episode these fields live directly on the scene. Caption time is absolute. Notes use scene-relative seconds, with a start, end, title and optional body. Use ordered non-overlapping notes within the final duration. Check after retiming narration. Custom and component layers draw above the experiment, below text. Mark time compression, omitted forces and assumptions in the authored copy.

| Kind | Inputs and interpretation |
|---|---|
| flight | speed in m/s, two cases with gravity in m/s² and label. start is the release time. rate is model seconds per screen second. Height is displacement from release. Constant acceleration, no drag or bounce. |
| orbit | inner and outer in planetary radii, tilt in radians, turns for the surface rotation and seed for the sky and particles. Kepler trajectories use normalized units. The camera changes latitude. Terrain colors, clouds, ring opacity, glints and projected shadows are illustrations. Geometry uses the existing countries50 asset. No climate or ring formation prediction. |
| flood | gate fraction, left and right dimensionless initial depths, release in screen seconds, rate in model units per second and seed. Maximum 30 model time units. A one-dimensional shallow-water solver uses reflecting ends, a wet bed, Rusanov flux and adaptive CFL substeps. The city is a generated backdrop. Building collisions, foam, barrier fragments and spray are visual effects. No engineering or flood risk estimates. |

## Testing

Run npm test and npm run test:render. The latter captures a native timeline and a shuffled mixed timeline with a legacy physics shot and compares PNG digests. The numerical tests cover flight time, orbit closure, mass conservation and positive depth. Export with python shorts.py product export.

For the review kit, place its sim folder beside the repository. From the repository root run python ../sim/sound.py then python ../sim/run.py. These demonstration scores require NumPy and SciPy only for offline generation. FFmpeg, ffprobe and the usual engine dependencies are required. The scripts overwrite the three demonstration files in the kit. No published channel is selected or changed.
