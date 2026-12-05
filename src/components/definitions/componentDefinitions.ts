import arduinoUnoAsset from '../../../assets/components/svg/arduino-uno.svg?url';
import ledAsset from '../../../assets/components/svg/led.svg?url';
import resistorAsset from '../../../assets/components/svg/resistor.svg?url';
import arduinoUnoJson from './arduino-uno-r3.json';
import ledJson from './led-5mm.json';
import resistorJson from './resistor-axial.json';

export type ComponentVisualProperty = 'lit' | 'color';
export type TerminalHandleType = 'source' | 'target';

export interface ComponentTerminalDefinition {
  id: string;
  label: string;
  x: number;
  y: number;
  handleType: TerminalHandleType;
  showLabel: boolean;
}

export interface ComponentVisualDefinition {
  schemaVersion: 1;
  id: string;
  displayName: string;
  svgAsset: string;
  defaultSize: {
    width: number;
    height: number;
  };
  terminals: ComponentTerminalDefinition[];
  visualProperties: ComponentVisualProperty[];
}

export interface Point {
  x: number;
  y: number;
}

const visualPropertyNames = new Set<ComponentVisualProperty>(['lit', 'color']);
const handleTypes = new Set<TerminalHandleType>(['source', 'target']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function validateComponentDefinition(value: unknown): ComponentVisualDefinition {
  if (!isRecord(value) || value.schemaVersion !== 1 || typeof value.id !== 'string' ||
    typeof value.displayName !== 'string' || typeof value.svgAsset !== 'string') {
    throw new Error('Invalid component visual definition header.');
  }
  if (!isRecord(value.defaultSize) || typeof value.defaultSize.width !== 'number' ||
    typeof value.defaultSize.height !== 'number' || value.defaultSize.width <= 0 || value.defaultSize.height <= 0) {
    throw new Error(`Invalid default size for ${value.id}.`);
  }
  if (!Array.isArray(value.terminals) || value.terminals.length === 0) {
    throw new Error(`Component ${value.id} must define at least one terminal.`);
  }

  const terminalIds = new Set<string>();
  const terminals = value.terminals.map((terminal) => {
    if (!isRecord(terminal) || typeof terminal.id !== 'string' || typeof terminal.label !== 'string' ||
      typeof terminal.x !== 'number' || typeof terminal.y !== 'number' ||
      terminal.x < 0 || terminal.x > 1 || terminal.y < 0 || terminal.y > 1 ||
      !handleTypes.has(terminal.handleType as TerminalHandleType) || typeof terminal.showLabel !== 'boolean') {
      throw new Error(`Invalid terminal in ${value.id}.`);
    }
    if (terminalIds.has(terminal.id)) throw new Error(`Duplicate terminal ${terminal.id} in ${value.id}.`);
    terminalIds.add(terminal.id);
    return terminal as unknown as ComponentTerminalDefinition;
  });

  if (!Array.isArray(value.visualProperties) ||
    !value.visualProperties.every((property) => visualPropertyNames.has(property as ComponentVisualProperty))) {
    throw new Error(`Invalid visual properties for ${value.id}.`);
  }

  return {
    schemaVersion: 1,
    id: value.id,
    displayName: value.displayName,
    svgAsset: value.svgAsset,
    defaultSize: {
      width: value.defaultSize.width,
      height: value.defaultSize.height,
    },
    terminals,
    visualProperties: [...value.visualProperties] as ComponentVisualProperty[],
  };
}

const definitions = [arduinoUnoJson, ledJson, resistorJson].map(validateComponentDefinition);
const definitionsById = new Map(definitions.map((definition) => [definition.id, definition]));
const assetsByName: Record<string, string> = {
  'arduino-uno.svg': arduinoUnoAsset,
  'led.svg': ledAsset,
  'resistor.svg': resistorAsset,
};

export function getComponentDefinition(componentId: string): ComponentVisualDefinition {
  const definition = definitionsById.get(componentId);
  if (!definition) throw new Error(`Unknown visual component: ${componentId}`);
  return definition;
}

export function getComponentAsset(definition: ComponentVisualDefinition): string {
  const asset = assetsByName[definition.svgAsset];
  if (!asset) throw new Error(`Missing SVG asset ${definition.svgAsset}.`);
  return asset;
}

export function resolveTerminalOffset(
  definition: ComponentVisualDefinition,
  terminalId: string,
): Point {
  const terminal = definition.terminals.find((item) => item.id === terminalId);
  if (!terminal) throw new Error(`Unknown terminal ${terminalId} on ${definition.id}.`);
  return {
    x: terminal.x * definition.defaultSize.width,
    y: terminal.y * definition.defaultSize.height,
  };
}

export function resolveTerminalCanvasPosition(
  definition: ComponentVisualDefinition,
  terminalId: string,
  nodePosition: Point,
): Point {
  const offset = resolveTerminalOffset(definition, terminalId);
  return {x: nodePosition.x + offset.x, y: nodePosition.y + offset.y};
}
