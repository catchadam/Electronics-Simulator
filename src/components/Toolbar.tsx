import { Play, RotateCcw, Square } from 'lucide-react';
import kuriousLogoUrl from '../assets/kurious-logo.svg';
import { useSimulatorStore } from '../store/simulatorStore';

export function Toolbar() {
  const { status, artifact, compileAndRun, stopSimulation, resetSimulation } = useSimulatorStore();
  const busy = status === 'compiling';

  return (
    <div className="toolbar">
      <div className="toolbar-title"><img className="toolbar-logo" src={kuriousLogoUrl} alt="Kurious" /><span>Electronics Lab</span></div>
      <div className="toolbar-actions">
        {status === 'running' ? (
          <button className="btn-danger" onClick={stopSimulation} title="Stop simulation">
            <Square size={16} /> Stop
          </button>
        ) : (
          <button className="btn-primary" onClick={() => void compileAndRun()} disabled={busy} title="Compile with Arduino CLI and run">
            <Play size={16} /> {busy ? 'Compiling...' : 'Compile & Run'}
          </button>
        )}
        <button className="btn-icon" onClick={resetSimulation} disabled={!artifact || busy} title="Reset AVR runtime" aria-label="Reset AVR runtime">
          <RotateCcw size={20} />
        </button>
      </div>
    </div>
  );
}
