import { Handle, Position } from '@xyflow/react';

interface LEDNodeData {
  color?: string;
  on?: boolean;
  warning?: string;
}

export function LEDNode({ data }: { data: LEDNodeData }) {
  const { color = 'red', on = false, warning } = data;
  return (
    <div className="led-component" title={warning || (on ? 'LED on' : 'LED off')}>
      <Handle type="target" position={Position.Left} id="anode" />
      <span className="terminal-label terminal-label-left">A</span>
      <div className={`led-node ${on ? 'on' : ''}`} style={{ '--led-color': color } as React.CSSProperties} />
      <span className="terminal-label terminal-label-right">K</span>
      <Handle type="target" position={Position.Right} id="cathode" />
      {warning && <div className="circuit-warning">{warning}</div>}
    </div>
  );
}
