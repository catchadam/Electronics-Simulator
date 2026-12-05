import type { CircuitDocument, LedComponent, ResistorComponent, TerminalId } from '../domain/circuit';
import { TERMINALS } from '../domain/circuit';
import type { Netlist } from './netlist';

export interface LedModelState {
  on: boolean;
  powered: boolean;
  warning?: string;
}

function netOf(netlist: Netlist, terminal: TerminalId): string | undefined {
  return netlist.terminalNet.get(terminal);
}

export function evaluateLed(
  document: CircuitDocument,
  netlist: Netlist,
  pinStates: ReadonlyMap<TerminalId, boolean>,
): LedModelState {
  const led = document.components.find((component): component is LedComponent => component.kind === 'led');
  const resistor = document.components.find((component): component is ResistorComponent => component.kind === 'resistor');
  if (!led || !resistor) return { on: false, powered: false, warning: 'LED and resistor are required.' };
  if (resistor.resistanceOhms <= 0) return { on: false, powered: false, warning: 'A positive resistor value is required.' };

  const d13Net = netOf(netlist, TERMINALS.unoD13);
  const groundNet = netOf(netlist, TERMINALS.unoGround);
  const anodeNet = netOf(netlist, TERMINALS.ledAnode);
  const cathodeNet = netOf(netlist, TERMINALS.ledCathode);
  const resistorNet1 = netOf(netlist, TERMINALS.resistor1);
  const resistorNet2 = netOf(netlist, TERMINALS.resistor2);

  const resistorFeedsAnode =
    (resistorNet1 === d13Net && resistorNet2 === anodeNet) ||
    (resistorNet2 === d13Net && resistorNet1 === anodeNet);
  const cathodeGrounded = cathodeNet === groundNet;
  const correctlyConnected = Boolean(resistorFeedsAnode && cathodeGrounded && anodeNet !== cathodeNet);

  if (!correctlyConnected) {
    const reversed = anodeNet === groundNet && (cathodeNet === resistorNet1 || cathodeNet === resistorNet2);
    return {
      on: false,
      powered: false,
      warning: reversed ? 'LED polarity is reversed.' : 'Circuit path is incomplete or missing the series resistor.',
    };
  }

  const drivenHigh = pinStates.get(TERMINALS.unoD13) === true;
  return { on: drivenHigh, powered: true };
}
