# Reusable sets

The core runs in Node and a WebGL browser. Blender is optional. The engine includes three shared set recipes, eleven reusable parts and a neutral procedural example. See SETS.md for the catalog and the optional Blender build. Keep character packages in the projects that own them. No fetch or account is required to render a local set after installation.

## First render

From the engine root, install the locked Node dependencies with npm ci and install Playwright Chromium. These commands write new paths only.

```sh
node tools/environment/example.mjs court.json 7
node tools/environment/render.mjs court.json court.png morning
node tools/environment/example.mjs court.glb 7
```

Pass morning, noon, sunset or night. To run without accelerated WebGL set SHORTS_SOFTWARE_GL=1. The browser mock origin exposes only the selected JSON and engine modules. The preview is a still. Supply it as a background for a fixed shot or render a fresh frame from the same set for each camera pose.

## Author and reuse

Call buildScene(THREE, builder, options) from sdk/environment/kit.mjs. Run trusted builders only. The return value contains version 1 data in metres with Y up and positive Z toward the viewer. The view has from and to vectors and a vertical fov in degrees. The numeric seed is a uint32. The example demonstrates box, cyl, lathe, light, solid and scatter. The kit also provides ball, rod, custom indexed mesh and seeded rng. RGB hex material colors are sRGB. Rotation is XYZ in radians. Scatter enforces centre distances, so reserve clear areas for performers.

The stage API in sdk/environment/view.mjs takes THREE, a canvas, a compiled world and optional width, height and shadowSize. Call addActor(image, {at, height}) with a transparent character lit for the same time of day. The actor plane is upright in XY and anchored at the bottom centre. It casts a cutout shadow and uses the depth buffer. Update the source canvas texture when changing poses. For large angle changes supply the appropriate rig view. The plane cannot model the hidden side of a character. Call draw(camera, period) for each view and dispose() after playback. The Node wrapper preview in tools/environment/render.mjs exposes add, frame and close.

Use world.solids as boxes for approach or contactMotion from sdk/physics. These are authored axis-aligned collision envelopes. Decorative details have no automatic collider. stageMarks(world, marks, {half, height}) checks the footprint and standing height of each performer against the bounds. Marks contain id, at and optional yaw in degrees. Check the path separately with sweepRoute.

A sets.json registry uses version 1 and a sets array. Each entry has id, a scene object containing a relative file and lowercase SHA-256 in sha256, named cameras, marks, looks and optional exports keyed by file type with the same file and sha256 fields. Call loadSet(path, id, {verifyExports:true}) in tools/environment/registry.mjs to validate local content and retrieve world, cameras, marks and looks. Rebuild from the same seed with the locked Three version and compare the JSON digest before publishing a new pack. See ENVIRONMENT-ASSETS.md for optional CC0 textures.

## Interchange

exportGLB(world) in sdk/environment/glb.mjs writes portable geometry, PBR surfaces, a camera, point lights and collision metadata. The custom sky, procedural brush shading and animated actors are runtime features. Use the native preview to judge the look. For an editable Cycles scene run the following with Blender 4.3 or later.

```sh
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/lookdev/environment.py -- court.json court.blend
```

The adapter converts (x,y,z) to (x,-z,y) and embeds the input hash. Denoising defaults to off. For art direction in Blender use tools/lookdev/scatter.py with an open emitter mesh, upright prototypes and explicit spacing. project_uv bakes a camera projection and backdrop creates a plate. Keep foreground silhouettes in geometry when moving away from the projection camera.
