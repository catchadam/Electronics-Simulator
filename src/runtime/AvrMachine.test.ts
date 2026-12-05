import { describe, expect, it } from 'vitest';
import blinkHex from '../test/fixtures/blink-fast/blink-fast.hex?raw';
import { ARDUINO_UNO_PROFILE } from '../domain/boardProfile';
import { parseIntelHex } from './intelHex';
import { AvrMachine } from './AvrMachine';

describe('AvrMachine GPIO propagation', () => {
  it('executes real Arduino firmware and publishes PB5/D13 transitions', () => {
    const parsed = parseIntelHex(blinkHex, ARDUINO_UNO_PROFILE.flashBytes);
    const transitions: Array<{ high: boolean; cycles: number }> = [];
    const machine = new AvrMachine(parsed.program, ARDUINO_UNO_PROFILE, (high, cycles) => transitions.push({ high, cycles }));

    for (let chunk = 0; chunk < 20 && transitions.length < 4; chunk += 1) machine.runCycles(100_000);

    expect(transitions.length).toBeGreaterThanOrEqual(3);
    expect(transitions.slice(0, 3).map((item) => item.high)).toEqual([true, false, true]);
    const transitionMs = (transitions[1].cycles - transitions[0].cycles) * 1000 / ARDUINO_UNO_PROFILE.clockHz;
    expect(transitionMs).toBeGreaterThan(1.9);
    expect(transitionMs).toBeLessThan(2.2);
  });
});
