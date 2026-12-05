export type RuntimeCommand =
  | { type: 'load'; hex: string }
  | { type: 'start' }
  | { type: 'stop' }
  | { type: 'reset' }
  | { type: 'dispose' };

export type RuntimeEvent =
  | { type: 'loaded'; bytesLoaded: number }
  | { type: 'lifecycle'; state: 'idle' | 'running' | 'stopped' | 'reset' | 'disposed' }
  | { type: 'pin'; pin: 'D13'; high: boolean; cycles: number }
  | { type: 'error'; message: string };
