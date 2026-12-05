# KBlox Electronics Simulator

Standalone handoff of the existing Electronics Lab, scoped to the simulator. The baseline is a preset Arduino Uno Blink circuit with an LED and a resistor, a wiring canvas, sketch editor, and AVR runtime. This is a starting point for expanding Basic Circuits, not a general-purpose circuit solver.

## Run locally

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:8602. The canvas can load without a compiler. For **Compile & Run** in development, install Arduino CLI 1.2.0 and the Arduino AVR 1.8.7 core:

```sh
arduino-cli core update-index
arduino-cli core install arduino:avr@1.8.7
```

Restart Vite after adding the CLI to PATH. If the CLI is not on PATH, set the `ARDUINO_CLI_PATH` environment variable to the executable before starting Vite. The compiler is for local development only; do not expose the Vite dev server publicly. The static build does not bundle Arduino CLI or connect to a production compiler by default.

```sh
npm run typecheck
npm test
npm run build
```

Core files: `src/components` renders the workspace, `src/store` manages the starter and session, `src/simulation` contains the netlist and LED model, and `src/runtime` runs the AVR worker. The optional Practice Lab bridge is self-contained and inactive when the app is opened standalone.

## First milestone: Basic Circuits

1. Week 1: Reproduce the baseline and identify gaps for LED + resistor, series vs. parallel, and switch/open circuit.
2. Week 2: Demo wiring and taking a simulated reading, then changing the circuit and comparing the result.
3. Week 3: Deliver three guided exercises, a verification checklist with expected readings, and a preview a trainer can use without a developer.

Keep LMS integration, physical board upload, and new microcontroller emulation outside this milestone. Use pull requests and demo tangible progress weekly.

Source baseline: KBlox Environment `main`, snapshot `2c6da43f6c3e4e9a68106000afce5642b5393580`, Electronics app only. This repo starts with clean history and requires no access to the parent codebase. Production endpoints, deployment configuration, and unrelated application source are excluded.
