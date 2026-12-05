import { Toolbar } from './components/Toolbar';
import { CanvasArea } from './components/CanvasArea';
import { CodeEditor } from './components/CodeEditor';
import { CircuitBoard, Lightbulb, Minus } from 'lucide-react';

function App() {
  return (
    <div className="app-container">
      <Toolbar />
      
      <div className="workspace">
        <div className="components-panel">
          <div className="components-header">
            Components
          </div>
          <div className="component-list">
            <div className="component-item">
              <div className="component-icon">
                <CircuitBoard size={20} color="#0f7b81" />
              </div>
              <div><strong>Arduino Uno R3</strong><small>ATmega328P · 16 MHz</small></div>
            </div>
            <div className="component-item">
              <div className="component-icon">
                <Minus size={20} color="#92400e" />
              </div>
              <div><strong>Resistor</strong><small>220 ohm series protection</small></div>
            </div>
            <div className="component-item">
              <div className="component-icon">
                <Lightbulb size={20} color="#ef4444" />
              </div>
              <div><strong>Red LED</strong><small>Anode and cathode</small></div>
            </div>
          </div>
        </div>
        
        <CanvasArea />
        
        <CodeEditor />
      </div>
    </div>
  );
}

export default App;
