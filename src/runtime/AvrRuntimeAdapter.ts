import type { RuntimeCommand, RuntimeEvent } from './protocol';

export interface RuntimeWorker {
  onmessage: ((event: MessageEvent<RuntimeEvent>) => void) | null;
  postMessage(message: RuntimeCommand): void;
  terminate(): void;
}

export type RuntimeEventListener = (event: RuntimeEvent) => void;

function createRuntimeWorker(): RuntimeWorker {
  return new Worker(new URL('./avr.worker.ts', import.meta.url), { type: 'module' });
}

export class AvrRuntimeAdapter {
  private listener: RuntimeEventListener = () => undefined;

  constructor(private readonly worker: RuntimeWorker = createRuntimeWorker()) {
    this.worker.onmessage = (event) => this.listener(event.data);
  }

  setEventListener(listener: RuntimeEventListener): void {
    this.listener = listener;
  }

  load(hex: string): void { this.worker.postMessage({ type: 'load', hex }); }
  start(): void { this.worker.postMessage({ type: 'start' }); }
  stop(): void { this.worker.postMessage({ type: 'stop' }); }
  reset(): void { this.worker.postMessage({ type: 'reset' }); }

  dispose(): void {
    this.worker.postMessage({ type: 'dispose' });
    this.worker.terminate();
  }
}
