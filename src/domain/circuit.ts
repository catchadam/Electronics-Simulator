export type TerminalId = string;

export interface TerminalDefinition {
  id: TerminalId;
  componentId: string;
  name: string;
  role: 'digital-output' | 'ground' | 'passive' | 'anode' | 'cathode';
}

interface ComponentBase {
  id: string;
  terminals: TerminalDefinition[];
}

export interface ArduinoUnoComponent extends ComponentBase {
  kind: 'arduino-uno';
  boardProfileId: 'arduino-uno';
}

export interface ResistorComponent extends ComponentBase {
  kind: 'resistor';
  resistanceOhms: number;
}

export interface LedComponent extends ComponentBase {
  kind: 'led';
  color: 'red';
  forwardVoltage: number;
}

export type CircuitComponent = ArduinoUnoComponent | ResistorComponent | LedComponent;

export interface CircuitWire {
  id: string;
  from: TerminalId;
  to: TerminalId;
}

export interface CircuitDocument {
  version: 1;
  components: CircuitComponent[];
  wires: CircuitWire[];
}

export const TERMINALS = {
  unoD13: 'uno-1:D13',
  unoGround: 'uno-1:GND',
  resistor1: 'resistor-1:1',
  resistor2: 'resistor-1:2',
  ledAnode: 'led-1:anode',
  ledCathode: 'led-1:cathode',
} as const;

export function createBlinkCircuit(wires: CircuitWire[]): CircuitDocument {
  return {
    version: 1,
    components: [
      {
        id: 'uno-1',
        kind: 'arduino-uno',
        boardProfileId: 'arduino-uno',
        terminals: [
          { id: TERMINALS.unoD13, componentId: 'uno-1', name: 'D13', role: 'digital-output' },
          { id: TERMINALS.unoGround, componentId: 'uno-1', name: 'GND', role: 'ground' },
        ],
      },
      {
        id: 'resistor-1',
        kind: 'resistor',
        resistanceOhms: 220,
        terminals: [
          { id: TERMINALS.resistor1, componentId: 'resistor-1', name: '1', role: 'passive' },
          { id: TERMINALS.resistor2, componentId: 'resistor-1', name: '2', role: 'passive' },
        ],
      },
      {
        id: 'led-1',
        kind: 'led',
        color: 'red',
        forwardVoltage: 2,
        terminals: [
          { id: TERMINALS.ledAnode, componentId: 'led-1', name: 'anode', role: 'anode' },
          { id: TERMINALS.ledCathode, componentId: 'led-1', name: 'cathode', role: 'cathode' },
        ],
      },
    ],
    wires,
  };
}

const HANDLE_TERMINALS: Record<string, TerminalId> = {
  'uno-1:pin13': TERMINALS.unoD13,
  'uno-1:gnd': TERMINALS.unoGround,
  'resistor-1:terminal1': TERMINALS.resistor1,
  'resistor-1:terminal2': TERMINALS.resistor2,
  'led-1:anode': TERMINALS.ledAnode,
  'led-1:cathode': TERMINALS.ledCathode,
};

export interface RenderEdgeLike {
  id: string;
  source: string;
  sourceHandle?: string | null;
  target: string;
  targetHandle?: string | null;
}

export function renderEdgesToCircuitDocument(edges: RenderEdgeLike[]): CircuitDocument {
  const wires = edges.flatMap((edge) => {
    const from = HANDLE_TERMINALS[`${edge.source}:${edge.sourceHandle || ''}`];
    const to = HANDLE_TERMINALS[`${edge.target}:${edge.targetHandle || ''}`];
    return from && to ? [{ id: edge.id, from, to }] : [];
  });
  return createBlinkCircuit(wires);
}
