import { Handle, Position } from '@xyflow/react';

export function ArduinoUnoNode() {
  return (
    <div className="uno-node">
      <div className="uno-header">Arduino Uno R3</div>
      <div className="uno-chip">ATmega328P</div>
      <div className="uno-terminal uno-terminal-d13">
        <span>D13 / PB5</span>
        <Handle type="source" position={Position.Right} id="pin13" />
      </div>
      <div className="uno-terminal uno-terminal-ground">
        <span>GND</span>
        <Handle type="source" position={Position.Right} id="gnd" />
      </div>
      <div className="uno-usb" aria-hidden="true" />
      <div className="uno-jack" aria-hidden="true" />
    </div>
  );
}
