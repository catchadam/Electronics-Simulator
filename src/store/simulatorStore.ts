import { create } from 'zustand';
import type { Edge, Node } from '@xyflow/react';
import { LocalArduinoCliCompilerProvider } from '../compiler/LocalArduinoCliCompilerProvider';
import { ARDUINO_UNO_PROFILE } from '../domain/boardProfile';
import { computeSourceRevision, isCompileResultCurrent, type FirmwareArtifact } from '../domain/compiler';
import { renderEdgesToCircuitDocument } from '../domain/circuit';
import { SimulationController } from '../simulation/SimulationController';

export type SimulationStatus = 'idle' | 'compiling' | 'running' | 'stopped' | 'error';
export type SimulatorNode = Node<Record<string, unknown>>;

export const DEFAULT_CODE = `void setup() {
  pinMode(13, OUTPUT);
}

void loop() {
  digitalWrite(13, HIGH);
  delay(1000);
  digitalWrite(13, LOW);
  delay(1000);
}`;

const initialNodes: SimulatorNode[] = [
  { id: 'uno-1', type: 'arduino-uno', className: 'component-visual-node', position: { x: 40, y: 80 }, data: { componentId: 'arduino-uno-r3' } },
  { id: 'resistor-1', type: 'resistor', className: 'component-visual-node', position: { x: 410, y: 62 }, data: { componentId: 'resistor-axial', label: '220 ohm', resistanceOhms: 220 } },
  { id: 'led-1', type: 'led', className: 'component-visual-node', position: { x: 610, y: 84 }, data: { componentId: 'led-5mm', label: 'LED', color: 'red', on: false } },
];

const initialEdges: Edge[] = [
  { id: 'wire-d13-resistor', source: 'uno-1', sourceHandle: 'pin13', target: 'resistor-1', targetHandle: 'terminal1' },
  { id: 'wire-resistor-led', source: 'resistor-1', sourceHandle: 'terminal2', target: 'led-1', targetHandle: 'anode' },
  { id: 'wire-led-ground', source: 'uno-1', sourceHandle: 'gnd', target: 'led-1', targetHandle: 'cathode' },
];

interface SimulatorState {
  code: string;
  status: SimulationStatus;
  artifact: FirmwareArtifact | null;
  consoleOutput: string;
  blinkIntervalMs: number | null;
  nodes: SimulatorNode[];
  edges: Edge[];
  setCode(code: string): void;
  setNodes(nodes: SimulatorNode[]): void;
  setEdges(edges: Edge[]): void;
  compileAndRun(): Promise<void>;
  stopSimulation(): void;
  resetSimulation(): void;
  clearConsole(): void;
}

const compiler = new LocalArduinoCliCompilerProvider();
const controller = new SimulationController(renderEdgesToCircuitDocument(initialEdges));
let lastTransitionCycles: number | null = null;
let controllerDisposed = false;

function cloneNodes(): SimulatorNode[] {
  return initialNodes.map((node) => ({ ...node, position: { ...node.position }, data: { ...node.data } }));
}

function cloneEdges(): Edge[] {
  return initialEdges.map((edge) => ({ ...edge }));
}

function appendLine(current: string, line: string): string {
  return `${current}${current ? '\n' : ''}${line}`;
}

export const useSimulatorStore = create<SimulatorState>((set, get) => ({
  code: DEFAULT_CODE,
  status: 'idle',
  artifact: null,
  consoleOutput: 'Ready. Compile & Run uses the Arduino Uno toolchain.',
  blinkIntervalMs: null,
  nodes: initialNodes,
  edges: initialEdges,

  setCode: (code) => set({ code }),
  setNodes: (nodes) => set({ nodes }),
  setEdges: (edges) => {
    set({ edges });
    controller.setCircuitDocument(renderEdgesToCircuitDocument(edges));
  },

  compileAndRun: async () => {
    if (get().status === 'compiling' || get().status === 'running') return;
    const files = [{ path: 'main.ino', content: get().code }];
    const revision = await computeSourceRevision(files);
    lastTransitionCycles = null;
    set({
      status: 'compiling',
      artifact: null,
      blinkIntervalMs: null,
      consoleOutput: `Compiling main.ino for ${ARDUINO_UNO_PROFILE.fqbn}...`,
    });

    try {
      const result = await compiler.compile({ board: 'arduino-uno', files, sourceRevision: revision });
      const currentRevision = await computeSourceRevision([{ path: 'main.ino', content: get().code }]);
      if (result.sourceRevision !== currentRevision) {
        set({ status: 'error', consoleOutput: appendLine(get().consoleOutput, 'Discarded stale compiler output because the editor changed.') });
        return;
      }
      const diagnosticText = result.diagnostics.map((item) => {
        const location = item.file ? `${item.file}${item.line ? `:${item.line}${item.column ? `:${item.column}` : ''}` : ''}: ` : '';
        return `[${item.severity.toUpperCase()}] ${location}${item.message}`;
      }).join('\n');
      if (!result.success || !result.artifact) {
        set({ status: 'error', consoleOutput: appendLine(get().consoleOutput, diagnosticText || 'Compilation failed.') });
        return;
      }
      if (!isCompileResultCurrent(result, currentRevision)) {
        set({ status: 'error', consoleOutput: appendLine(get().consoleOutput, 'Compiler artifact identity did not match the current source.') });
        return;
      }

      set({
        artifact: result.artifact,
        consoleOutput: [
          diagnosticText,
          `Loaded ${result.artifact.byteLength} firmware bytes.`,
          `Artifact ${result.artifact.sha256.slice(0, 12)} from source ${revision.slice(0, 12)}.`,
          `Toolchain: ${result.artifact.toolchainIdentity}`,
        ].filter(Boolean).join('\n'),
      });
      controller.load(result.artifact.hex);
      controller.start();
    } catch (error) {
      set({
        status: 'error',
        consoleOutput: appendLine(get().consoleOutput, error instanceof Error ? error.message : 'Compile service failed.'),
      });
    }
  },

  stopSimulation: () => {
    controller.stop();
    set({ status: 'stopped', consoleOutput: appendLine(get().consoleOutput, 'Simulation stopped.') });
  },

  resetSimulation: () => {
    if (!get().artifact) return;
    lastTransitionCycles = null;
    controller.reset();
    set({ blinkIntervalMs: null, consoleOutput: appendLine(get().consoleOutput, 'AVR runtime reset.') });
  },

  clearConsole: () => set({ consoleOutput: '' }),
}));

export function openBlinkStarter(): void {
  if (controllerDisposed) throw new Error('The Electronics runtime has been disposed.');
  controller.stop();
  lastTransitionCycles = null;
  const edges = cloneEdges();
  controller.setCircuitDocument(renderEdgesToCircuitDocument(edges));
  useSimulatorStore.setState({
    code: DEFAULT_CODE,
    status: 'idle',
    artifact: null,
    consoleOutput: 'Ready. Compile & Run uses the Arduino Uno toolchain.',
    blinkIntervalMs: null,
    nodes: cloneNodes(),
    edges,
  });
}

export function isBlinkStarterDirty(): boolean {
  const state = useSimulatorStore.getState();
  if (state.code !== DEFAULT_CODE || state.edges.length !== initialEdges.length || state.nodes.length !== initialNodes.length) return true;
  const positionsMatch = state.nodes.every((node) => {
    const initial = initialNodes.find((item) => item.id === node.id);
    return Boolean(initial && initial.position.x === node.position.x && initial.position.y === node.position.y);
  });
  const edgesMatch = state.edges.every((edge) => initialEdges.some((initial) =>
    initial.id === edge.id && initial.source === edge.source && initial.target === edge.target &&
    initial.sourceHandle === edge.sourceHandle && initial.targetHandle === edge.targetHandle));
  return !positionsMatch || !edgesMatch;
}

export function disposeSimulator(): void {
  if (controllerDisposed) return;
  controllerDisposed = true;
  controller.dispose();
  useSimulatorStore.setState({status: 'stopped', blinkIntervalMs: null});
}

controller.setUpdateListener((update) => {
  let blinkIntervalMs: number | null = useSimulatorStore.getState().blinkIntervalMs;
  if (update.cycles > 0) {
    if (lastTransitionCycles !== null) {
      blinkIntervalMs = (update.cycles - lastTransitionCycles) * 1000 / ARDUINO_UNO_PROFILE.clockHz;
    }
    lastTransitionCycles = update.cycles;
  }
  useSimulatorStore.setState((state) => ({
    blinkIntervalMs,
    nodes: state.nodes.map((node) => node.id === 'led-1'
      ? { ...node, data: { ...node.data, on: update.led.on, warning: update.led.warning } }
      : node),
  }));
});

controller.setRuntimeListener((event) => {
  if (event.type === 'lifecycle' && event.state === 'running') {
    useSimulatorStore.setState({ status: 'running' });
  } else if (event.type === 'loaded') {
    useSimulatorStore.setState((state) => ({ consoleOutput: appendLine(state.consoleOutput, `AVR8JS accepted ${event.bytesLoaded} bytes.`) }));
  } else if (event.type === 'error') {
    useSimulatorStore.setState((state) => ({ status: 'error', consoleOutput: appendLine(state.consoleOutput, `Runtime error: ${event.message}`) }));
  }
});

window.addEventListener('beforeunload', disposeSimulator, { once: true });
if (import.meta.hot) import.meta.hot.dispose(disposeSimulator);
