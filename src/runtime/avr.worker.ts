/// <reference lib="webworker" />
import { ARDUINO_UNO_PROFILE } from '../domain/boardProfile';
import { parseIntelHex } from './intelHex';
import type { RuntimeCommand, RuntimeEvent } from './protocol';
import { AvrMachine } from './AvrMachine';

let sourceHex = '';
let machine: AvrMachine | undefined;
let running = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let lastTick = 0;
let lastPublishedCycles = Number.NEGATIVE_INFINITY;
let pendingPin: { high: boolean; cycles: number } | undefined;
const MIN_PIN_EVENT_CYCLES = ARDUINO_UNO_PROFILE.clockHz / 120;

function send(event: RuntimeEvent): void {
  self.postMessage(event);
}

function clearScheduler(): void {
  if (timer !== undefined) clearTimeout(timer);
  timer = undefined;
}

function buildMachine(): number {
  if (!sourceHex) throw new Error('No firmware has been loaded.');
  const parsed = parseIntelHex(sourceHex, ARDUINO_UNO_PROFILE.flashBytes);
  lastPublishedCycles = Number.NEGATIVE_INFINITY;
  pendingPin = undefined;
  machine = new AvrMachine(parsed.program, ARDUINO_UNO_PROFILE, (high, cycles) => {
    if (cycles - lastPublishedCycles >= MIN_PIN_EVENT_CYCLES) {
      lastPublishedCycles = cycles;
      pendingPin = undefined;
      send({ type: 'pin', pin: 'D13', high, cycles });
    } else {
      pendingPin = { high, cycles };
    }
  });
  return parsed.bytesLoaded;
}

function flushPendingPin(): void {
  if (!machine || !pendingPin || machine.cpu.cycles - lastPublishedCycles < MIN_PIN_EVENT_CYCLES) return;
  const event = pendingPin;
  pendingPin = undefined;
  lastPublishedCycles = event.cycles;
  send({ type: 'pin', pin: 'D13', high: event.high, cycles: event.cycles });
}

function schedule(): void {
  if (!running || !machine) return;
  const now = performance.now();
  const elapsedMs = Math.max(0.25, Math.min(16, now - lastTick));
  lastTick = now;
  machine.runCycles(Math.min(256_000, Math.floor((ARDUINO_UNO_PROFILE.clockHz * elapsedMs) / 1000)));
  flushPendingPin();
  timer = setTimeout(schedule, 0);
}

function start(): void {
  if (!machine) throw new Error('Load firmware before starting the AVR runtime.');
  if (running) return;
  running = true;
  lastTick = performance.now();
  send({ type: 'lifecycle', state: 'running' });
  schedule();
}

self.onmessage = (message: MessageEvent<RuntimeCommand>) => {
  try {
    const command = message.data;
    if (command.type === 'load') {
      running = false;
      clearScheduler();
      sourceHex = command.hex;
      send({ type: 'loaded', bytesLoaded: buildMachine() });
      send({ type: 'lifecycle', state: 'idle' });
    } else if (command.type === 'start') {
      start();
    } else if (command.type === 'stop') {
      running = false;
      clearScheduler();
      send({ type: 'lifecycle', state: 'stopped' });
    } else if (command.type === 'reset') {
      const restart = running;
      running = false;
      clearScheduler();
      buildMachine();
      send({ type: 'lifecycle', state: 'reset' });
      if (restart) start();
    } else if (command.type === 'dispose') {
      running = false;
      clearScheduler();
      machine = undefined;
      sourceHex = '';
      send({ type: 'lifecycle', state: 'disposed' });
      self.close();
    }
  } catch (error) {
    send({ type: 'error', message: error instanceof Error ? error.message : 'AVR runtime failure.' });
  }
};

export {};
