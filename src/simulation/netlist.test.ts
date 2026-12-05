import { describe, expect, it } from 'vitest';
import { createBlinkCircuit, TERMINALS, type CircuitWire } from '../domain/circuit';
import { NetlistEngine } from './netlist';

const correctWires: CircuitWire[] = [
  { id: 'a', from: TERMINALS.unoD13, to: TERMINALS.resistor1 },
  { id: 'b', from: TERMINALS.resistor2, to: TERMINALS.ledAnode },
  { id: 'c', from: TERMINALS.ledCathode, to: TERMINALS.unoGround },
];

describe('NetlistEngine', () => {
  it('creates nets from wires while leaving resistor terminals on separate nets', () => {
    const netlist = new NetlistEngine().build(createBlinkCircuit(correctWires));
    expect(netlist.terminalNet.get(TERMINALS.unoD13)).toBe(netlist.terminalNet.get(TERMINALS.resistor1));
    expect(netlist.terminalNet.get(TERMINALS.resistor1)).not.toBe(netlist.terminalNet.get(TERMINALS.resistor2));
    expect(netlist.terminalNet.get(TERMINALS.resistor2)).toBe(netlist.terminalNet.get(TERMINALS.ledAnode));
  });

  it('invalidates topology after a wire change', () => {
    const engine = new NetlistEngine();
    const connected = engine.build(createBlinkCircuit(correctWires));
    const disconnected = engine.build(createBlinkCircuit(correctWires.slice(1)));
    expect(disconnected).not.toBe(connected);
    expect(disconnected.terminalNet.get(TERMINALS.unoD13)).not.toBe(disconnected.terminalNet.get(TERMINALS.resistor1));
  });
});
