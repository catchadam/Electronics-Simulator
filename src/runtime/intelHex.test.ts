import { describe, expect, it } from 'vitest';
import blinkHex from '../test/fixtures/blink-fast/blink-fast.hex?raw';
import { parseIntelHex } from './intelHex';

describe('Intel HEX loader', () => {
  it('loads a real Arduino Uno compiler artifact', () => {
    const result = parseIntelHex(blinkHex, 32_768);
    expect(result.bytesLoaded).toBeGreaterThan(100);
    expect(result.highestAddress).toBeLessThan(32_768);
    expect(result.program).toHaveLength(16_384);
  });

  it('rejects a bad checksum', () => {
    expect(() => parseIntelHex(':00000001FE', 32_768)).toThrow(/checksum/i);
  });
});
