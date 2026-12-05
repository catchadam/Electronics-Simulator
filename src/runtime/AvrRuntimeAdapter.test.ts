import { describe, expect, it } from 'vitest';
import { AvrRuntimeAdapter, type RuntimeWorker } from './AvrRuntimeAdapter';
import type { RuntimeCommand, RuntimeEvent } from './protocol';

class FakeWorker implements RuntimeWorker {
  onmessage: ((event: MessageEvent<RuntimeEvent>) => void) | null = null;
  commands: RuntimeCommand[] = [];
  terminated = false;
  postMessage(message: RuntimeCommand): void { this.commands.push(message); }
  terminate(): void { this.terminated = true; }
}

describe('AvrRuntimeAdapter lifecycle', () => {
  it('forwards load, start, stop, reset and dispose to the worker', () => {
    const worker = new FakeWorker();
    const runtime = new AvrRuntimeAdapter(worker);
    runtime.load(':00000001FF');
    runtime.start();
    runtime.stop();
    runtime.reset();
    runtime.dispose();
    expect(worker.commands.map((command) => command.type)).toEqual(['load', 'start', 'stop', 'reset', 'dispose']);
    expect(worker.terminated).toBe(true);
  });

  it('propagates bounded worker events', () => {
    const worker = new FakeWorker();
    const runtime = new AvrRuntimeAdapter(worker);
    const events: RuntimeEvent[] = [];
    runtime.setEventListener((event) => events.push(event));
    worker.onmessage?.({ data: { type: 'pin', pin: 'D13', high: true, cycles: 42 } } as MessageEvent<RuntimeEvent>);
    expect(events).toEqual([{ type: 'pin', pin: 'D13', high: true, cycles: 42 }]);
  });
});
