import {describe, expect, it} from 'vitest';
import {resolveComponentVisualPresentation} from '../SvgComponentNode';
import {
  getComponentDefinition,
  resolveTerminalCanvasPosition,
  resolveTerminalOffset,
  validateComponentDefinition,
} from './componentDefinitions';

describe('component visual definitions', () => {
  it('validates normalized terminal coordinates', () => {
    const definition = getComponentDefinition('arduino-uno-r3');
    expect(validateComponentDefinition(definition)).toEqual(definition);
    expect(definition.terminals.every((terminal) =>
      terminal.x >= 0 && terminal.x <= 1 && terminal.y >= 0 && terminal.y <= 1)).toBe(true);
  });

  it('resolves Uno D13 and GND to the supplied artwork anchors', () => {
    const definition = getComponentDefinition('arduino-uno-r3');
    const d13 = resolveTerminalOffset(definition, 'pin13');
    const ground = resolveTerminalOffset(definition, 'gnd');
    expect(d13.x).toBeCloseTo(109.7382, 4);
    expect(d13.y).toBeCloseTo(9.996, 4);
    expect(ground.x).toBeCloseTo(165.7656, 4);
    expect(ground.y).toBeCloseTo(200.004, 4);
  });

  it('uses the simulation-provided LED state', () => {
    const definition = getComponentDefinition('led-5mm');
    expect(resolveComponentVisualPresentation(definition, {on: true, color: 'red'})).toEqual({lit: true, color: 'red'});
    expect(resolveComponentVisualPresentation(definition, {on: false, color: 'red'})).toEqual({lit: false, color: 'red'});
  });

  it('moves a wire endpoint with its component position', () => {
    const definition = getComponentDefinition('resistor-axial');
    const before = resolveTerminalCanvasPosition(definition, 'terminal2', {x: 410, y: 62});
    const after = resolveTerminalCanvasPosition(definition, 'terminal2', {x: 455, y: 90});
    expect(before).toEqual({x: 582, y: 78.5});
    expect(after).toEqual({x: 627, y: 106.5});
    expect({x: after.x - before.x, y: after.y - before.y}).toEqual({x: 45, y: 28});
  });
});
