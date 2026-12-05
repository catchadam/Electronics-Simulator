import {
  CPU,
  AVRIOPort,
  AVRTimer,
  AVRUSART,
  avrInstruction,
  portBConfig,
  portCConfig,
  portDConfig,
  timer0Config,
  timer1Config,
  timer2Config,
  usart0Config,
} from 'avr8js';
import type { BoardProfile } from '../domain/boardProfile';

export type D13Listener = (high: boolean, cycles: number) => void;

export class AvrMachine {
  readonly cpu: CPU;
  private readonly peripherals: object[];

  constructor(program: Uint16Array, profile: BoardProfile, onD13: D13Listener) {
    this.cpu = new CPU(program, profile.sramBytes);
    const portB = new AVRIOPort(this.cpu, portBConfig);
    const portC = new AVRIOPort(this.cpu, portCConfig);
    const portD = new AVRIOPort(this.cpu, portDConfig);
    const timer0 = new AVRTimer(this.cpu, timer0Config);
    const timer1 = new AVRTimer(this.cpu, timer1Config);
    const timer2 = new AVRTimer(this.cpu, timer2Config);
    const usart = new AVRUSART(this.cpu, usart0Config, profile.clockHz);
    this.peripherals = [portB, portC, portD, timer0, timer1, timer2, usart];

    const d13 = profile.pins.D13;
    let previous = false;
    portB.addListener((value) => {
      const high = Boolean(value & (1 << d13.avrBit));
      if (high !== previous) {
        previous = high;
        onD13(high, this.cpu.cycles);
      }
    });
  }

  runCycles(cycleBudget: number): void {
    const target = this.cpu.cycles + Math.max(0, cycleBudget);
    while (this.cpu.cycles < target) {
      avrInstruction(this.cpu);
      this.cpu.tick();
    }
    void this.peripherals;
  }
}
