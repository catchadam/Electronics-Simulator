import type { CircuitDocument, TerminalId } from '../domain/circuit';

export interface Netlist {
  topologyHash: string;
  terminalNet: ReadonlyMap<TerminalId, string>;
  nets: ReadonlyMap<string, ReadonlySet<TerminalId>>;
}

class DisjointSet {
  private readonly parent = new Map<string, string>();

  add(value: string): void {
    if (!this.parent.has(value)) this.parent.set(value, value);
  }

  find(value: string): string {
    const parent = this.parent.get(value);
    if (!parent) throw new Error(`Unknown terminal ${value}`);
    if (parent === value) return value;
    const root = this.find(parent);
    this.parent.set(value, root);
    return root;
  }

  union(left: string, right: string): void {
    const leftRoot = this.find(left);
    const rightRoot = this.find(right);
    if (leftRoot !== rightRoot) {
      const [first, second] = [leftRoot, rightRoot].sort();
      this.parent.set(second, first);
    }
  }
}

export function topologyHash(document: CircuitDocument): string {
  return document.wires
    .map((wire) => `${wire.id}:${[wire.from, wire.to].sort().join('<->')}`)
    .sort()
    .join('|');
}

export class NetlistEngine {
  private cached?: Netlist;

  build(document: CircuitDocument): Netlist {
    const hash = topologyHash(document);
    if (this.cached?.topologyHash === hash) return this.cached;

    const terminalIds = document.components.flatMap((component) => component.terminals.map((terminal) => terminal.id));
    const known = new Set(terminalIds);
    const sets = new DisjointSet();
    terminalIds.forEach((terminal) => sets.add(terminal));

    for (const wire of document.wires) {
      if (!known.has(wire.from) || !known.has(wire.to)) {
        throw new Error(`Wire ${wire.id} references an unknown terminal.`);
      }
      sets.union(wire.from, wire.to);
    }

    const terminalNet = new Map<TerminalId, string>();
    const mutableNets = new Map<string, Set<TerminalId>>();
    for (const terminal of terminalIds) {
      const root = sets.find(terminal);
      const netId = `net:${root}`;
      terminalNet.set(terminal, netId);
      const members = mutableNets.get(netId) || new Set<TerminalId>();
      members.add(terminal);
      mutableNets.set(netId, members);
    }

    this.cached = { topologyHash: hash, terminalNet, nets: mutableNets };
    return this.cached;
  }

  invalidate(): void {
    this.cached = undefined;
  }
}
