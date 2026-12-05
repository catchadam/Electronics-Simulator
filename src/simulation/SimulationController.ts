import { TERMINALS, type CircuitDocument } from '../domain/circuit';
import type { RuntimeEvent } from '../runtime/protocol';
import { AvrRuntimeAdapter } from '../runtime/AvrRuntimeAdapter';
import { evaluateLed, type LedModelState } from './ledModel';
import { NetlistEngine } from './netlist';

export interface SimulationUpdate {
  led: LedModelState;
  pinHigh: boolean;
  cycles: number;
}

export interface SimulationRuntime {
  setEventListener(listener: (event: RuntimeEvent) => void): void;
  load(hex: string): void;
  start(): void;
  stop(): void;
  reset(): void;
  dispose(): void;
}

export class SimulationController {
  private readonly netlistEngine = new NetlistEngine();
  private readonly pinStates = new Map<string, boolean>();
  private document: CircuitDocument;
  private listener: (update: SimulationUpdate) => void = () => undefined;
  private runtimeListener: (event: RuntimeEvent) => void = () => undefined;

  constructor(document: CircuitDocument, private readonly runtime: SimulationRuntime = new AvrRuntimeAdapter()) {
    this.document = document;
    this.pinStates.set(TERMINALS.unoD13, false);
    this.runtime.setEventListener((event) => this.handleRuntimeEvent(event));
  }

  setUpdateListener(listener: (update: SimulationUpdate) => void): void {
    this.listener = listener;
    this.emit(0);
  }

  setRuntimeListener(listener: (event: RuntimeEvent) => void): void {
    this.runtimeListener = listener;
  }

  setCircuitDocument(document: CircuitDocument): void {
    this.document = document;
    this.netlistEngine.invalidate();
    this.emit(0);
  }

  load(hex: string): void {
    this.pinStates.set(TERMINALS.unoD13, false);
    this.emit(0);
    this.runtime.load(hex);
  }

  start(): void { this.runtime.start(); }

  stop(): void {
    this.runtime.stop();
    this.pinStates.set(TERMINALS.unoD13, false);
    this.emit(0);
  }

  reset(): void {
    this.pinStates.set(TERMINALS.unoD13, false);
    this.emit(0);
    this.runtime.reset();
  }

  dispose(): void { this.runtime.dispose(); }

  private handleRuntimeEvent(event: RuntimeEvent): void {
    this.runtimeListener(event);
    if (event.type === 'pin' && event.pin === 'D13') {
      this.pinStates.set(TERMINALS.unoD13, event.high);
      this.emit(event.cycles);
    }
  }

  private emit(cycles: number): void {
    const pinHigh = this.pinStates.get(TERMINALS.unoD13) === true;
    const netlist = this.netlistEngine.build(this.document);
    this.listener({ led: evaluateLed(this.document, netlist, this.pinStates), pinHigh, cycles });
  }
}
