import { Handle, Position } from '@xyflow/react';

export function ResistorNode() {
  return (
    <div className="resistor-component" title="220 ohm series resistor">
      <Handle type="target" position={Position.Left} id="terminal1" />
      <div className="resistor-lead" />
      <div className="resistor-body"><i /><i /><i /><i /></div>
      <div className="resistor-lead" />
      <Handle type="source" position={Position.Right} id="terminal2" />
      <span>220 ohm</span>
    </div>
  );
}
