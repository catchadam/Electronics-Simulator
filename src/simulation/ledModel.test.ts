import { describe, expect, it } from 'vitest';
import { createBlinkCircuit, TERMINALS, type CircuitWire } from '../domain/circuit';
import { evaluateLed } from './ledModel';
import { NetlistEngine } from './netlist';

const correctWires: CircuitWire[] = [
  { id: 'a', from: TERMINALS.unoD13, to: TERMINALS.resistor1 },
  { id: 'b', from: TERMINALS.resistor2, to: TERMINALS.ledAnode },
  { id: 'c', from: TERMINALS.ledCathode, to: TERMINALS.unoGround },
];

function evaluate(wires: CircuitWire[], high = true) {
  const document = createBlinkCircuit(wires);
  return evaluateLed(document, new NetlistEngine().build(document), new Map([[TERMINALS.unoD13, high]]));
}

describe('functional LED model', () => {
  it('follows the driven pin through a resistor and valid ground path', () => {
    expect(evaluate(correctWires, true)).toEqual({ on: true, powered: true });
    expect(evaluate(correctWires, false)).toEqual({ on: false, powered: true });
  });

  it('stays off when D13 is disconnected', () => {
    expect(evaluate(correctWires.slice(1))).toMatchObject({ on: false, powered: false });
  });

  it('stays off when ground is disconnected', () => {
    expect(evaluate(correctWires.slice(0, 2))).toMatchObject({ on: false, powered: false });
  });

  it('rejects reversed LED polarity', () => {
    const reversed: CircuitWire[] = [
      { id: 'a', from: TERMINALS.unoD13, to: TERMINALS.resistor1 },
      { id: 'b', from: TERMINALS.resistor2, to: TERMINALS.ledCathode },
      { id: 'c', from: TERMINALS.ledAnode, to: TERMINALS.unoGround },
    ];
    expect(evaluate(reversed)).toMatchObject({ on: false, powered: false, warning: 'LED polarity is reversed.' });
  });

  it('requires the resistor to bridge the D13 and anode nets', () => {
    const bypassed: CircuitWire[] = [
      { id: 'a', from: TERMINALS.unoD13, to: TERMINALS.ledAnode },
      { id: 'b', from: TERMINALS.ledCathode, to: TERMINALS.unoGround },
    ];
    expect(evaluate(bypassed)).toMatchObject({ on: false, powered: false });
  });
});
