import { describe, expect, it } from 'vitest';
import { createBlinkCircuit, TERMINALS, type CircuitWire } from '../domain/circuit';
import type { RuntimeEvent } from '../runtime/protocol';
import { SimulationController, type SimulationRuntime } from './SimulationController';

const correctWires: CircuitWire[] = [
  { id: 'a', from: TERMINALS.unoD13, to: TERMINALS.resistor1 },
  { id: 'b', from: TERMINALS.resistor2, to: TERMINALS.ledAnode },
  { id: 'c', from: TERMINALS.ledCathode, to: TERMINALS.unoGround },
];

class FakeRuntime implements SimulationRuntime {
  listener: (event: RuntimeEvent) => void = () => undefined;
  calls: string[] = [];
  setEventListener(listener: (event: RuntimeEvent) => void): void { this.listener = listener; }
  load(): void { this.calls.push('load'); }
  start(): void { this.calls.push('start'); }
  stop(): void { this.calls.push('stop'); }
  reset(): void { this.calls.push('reset'); }
  dispose(): void { this.calls.push('dispose'); }
}

describe('SimulationController', () => {
  it('bridges D13 events through the circuit and forces the LED off on stop/reset', () => {
    const runtime = new FakeRuntime();
    const controller = new SimulationController(createBlinkCircuit(correctWires), runtime);
    const states: boolean[] = [];
    controller.setUpdateListener((update) => states.push(update.led.on));
    runtime.listener({ type: 'pin', pin: 'D13', high: true, cycles: 100 });
    expect(states[states.length - 1]).toBe(true);
    controller.stop();
    expect(states[states.length - 1]).toBe(false);
    controller.reset();
    expect(states[states.length - 1]).toBe(false);
    expect(runtime.calls).toEqual(['stop', 'reset']);
  });

  it('re-evaluates the same firmware signal after topology changes', () => {
    const runtime = new FakeRuntime();
    const controller = new SimulationController(createBlinkCircuit(correctWires), runtime);
    let on = false;
    controller.setUpdateListener((update) => { on = update.led.on; });
    runtime.listener({ type: 'pin', pin: 'D13', high: true, cycles: 100 });
    expect(on).toBe(true);
    controller.setCircuitDocument(createBlinkCircuit(correctWires.slice(1)));
    expect(on).toBe(false);
  });
});
