import { UNO_BOARD_ID } from './compiler';

export interface BoardPinProfile {
  terminalId: string;
  arduinoPin: number;
  avrPort: 'B' | 'C' | 'D';
  avrBit: number;
}

export interface BoardProfile {
  id: typeof UNO_BOARD_ID;
  name: string;
  mcu: 'atmega328p';
  fqbn: 'arduino:avr:uno';
  clockHz: number;
  flashBytes: number;
  sramBytes: number;
  pins: Record<string, BoardPinProfile>;
  groundTerminals: readonly string[];
}

export const ARDUINO_UNO_PROFILE: BoardProfile = {
  id: UNO_BOARD_ID,
  name: 'Arduino Uno',
  mcu: 'atmega328p',
  fqbn: 'arduino:avr:uno',
  clockHz: 16_000_000,
  flashBytes: 32_768,
  sramBytes: 2_048,
  pins: {
    D13: { terminalId: 'uno-1:D13', arduinoPin: 13, avrPort: 'B', avrBit: 5 },
  },
  groundTerminals: ['uno-1:GND'],
};

export function resolveArduinoPin(profile: BoardProfile, pin: number): BoardPinProfile | undefined {
  return Object.values(profile.pins).find((candidate) => candidate.arduinoPin === pin);
}
