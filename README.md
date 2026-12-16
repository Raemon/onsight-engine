# Onsight Engine

A standalone climbing and parkour engine. It simulates a player at 120 Hz and provides a procedural full-body rig. The browser inspector starts with the rig alone. All geometry comes from the caller.

[Open the inspector](https://raemon.github.io/onsight-engine/) · [Geometry and input types](src/world-spec.d.ts) · [Physics reference](PHYSICS.md) · [Engine API](src/index.d.ts)

## Start

Use Node.js 20 or newer. There is no install or build step.

```sh
npm start
npm test
npm run validate -- geometry.json
npm run validate -- geometry.json inputs.json
```

The local inspector runs at [127.0.0.1:4147](http://127.0.0.1:4147/). It requires WebGL 2. Drag to rotate, scroll to zoom and use the corner button to reset the camera. Open or paste your own JSON to inspect the collision shapes. The file stays in the browser tab. Cyan lines mark detected grip segments.

**Play** enters first person. Use WASD to move, the mouse to aim, Shift to run, Space to jump and C or Ctrl to crouch. Left and right clicks control the corresponding hands. Q releases both hands. Escape returns to inspection. Restart resets the simulation. Unload removes the geometry.

## Supplying geometry

[WorldSpec](src/world-spec.d.ts) defines the complete input format. Only `spawn` and `boxes` are required.

- Coordinates use metres with Y up. Spawn is the centre of the feet. Yaw and pitch use radians. Zero yaw faces negative Z.
- Each box uses two XYZ triples. Minimum must be strictly below maximum on all three axes. Boxes are axis aligned. The standing body must be clear at spawn. Unsupported starts are allowed.
- Solids block movement. Contacts and bars permit body passage. The engine derives possible hand contacts from exposed top edges and nearby clearance. A face mask limits which sides contribute grips. A mask of zero disables them.
- `killY`, `waterY` and `goal` are optional. A goal is a volume tested against the feet after each tick. There is no implicit floor or objective.
- The validator accepts finite positions within ±1,000,000 m, up to 50,000 boxes and 500,000 spatial index entries per loaded set. Each box contributes once per touched 2 m grid cell, including endpoints. The inspector accepts files up to 16 MiB.

## Integration

Import the core directly in Node or a browser. The core has no DOM or rendering dependency.

```js
import { Simulation } from './src/index.js'

export function start(spec) {
  return new Simulation(spec)
}
```

Constructing a simulation also validates the input. Call `validate` separately when you want all diagnostics before starting.

- Call `sim.step(input)` once per fixed `DT`. The input is the current button state. Positive `mx` moves right and positive `mz` moves forward. Angles persist until changed. Omitted buttons are released. Read `sim.player`, `sim.events` and `sim.status` after each step.
- Pass `{ won: player => boolean }` as the second constructor argument for a custom success condition. Terminal states stop the simulation. Call `sim.reset()` to start again.
- Treat supplied data as immutable. Use `sim.replaceBoxes(boxes)` to swap the active collision set. The update checks the current body and hand contacts. A rejected change leaves the previous index in place.
- Use `sim.snapshot()` and `sim.restore(snapshot)` for controller state. Supply the matching geometry separately. Use `replay(spec, steps)` for a sequence of inputs with integer `ticks` durations.
- For rendering, import [View](src/view/index.d.ts) from `./src/view/index.js`. Construct with a canvas, call `view.load(sim)` and then `view.draw(secondsSinceLastFrame, interpolationFraction)` each frame. Call `view.load(null)` for the rig alone.

## Verification

Geometry validation checks structure, spawn clearance and collision indexing. Reachability requires evidence from play or a replay. The CLI accepts a JSON array of [ReplayStep](src/world-spec.d.ts) as its optional second file. It exits with code 1 on invalid geometry, replay death or an unmet goal after replay, and code 2 on input errors.

Tests use isolated contact measurements. `npm run reference` regenerates the physics reference and tuning declarations. The test suite checks both for drift.

The viewer uses a local copy of Three.js r164 under its [MIT license](vendor/THREE-LICENSE.txt).

## Publishing

GitHub Pages serves the root of `gh-pages`. Push changes to `main` to test the simulation, declarations and local browser inspector. Publish a tested commit with `git push origin main:gh-pages`. The Pages branch runs the browser checks against the public URL after the inspector files match.
