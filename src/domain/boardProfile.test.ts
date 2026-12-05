import { describe, expect, it } from 'vitest';
import { ARDUINO_UNO_PROFILE, resolveArduinoPin } from './boardProfile';

describe('Arduino Uno board profile', () => {
  it('maps Arduino D13 to ATmega328P PB5', () => {
    expect(resolveArduinoPin(ARDUINO_UNO_PROFILE, 13)).toEqual({
      terminalId: 'uno-1:D13',
      arduinoPin: 13,
      avrPort: 'B',
      avrBit: 5,
    });
    expect(ARDUINO_UNO_PROFILE.clockHz).toBe(16_000_000);
    expect(ARDUINO_UNO_PROFILE.flashBytes).toBe(32_768);
  });
});
