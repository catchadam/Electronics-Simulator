import React, { useRef } from 'react';
import Editor from '@monaco-editor/react';
import { useSimulatorStore } from '../store/simulatorStore';

export function CodeEditor() {
  const { code, setCode, status, consoleOutput, blinkIntervalMs } = useSimulatorStore();
  const serialEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll serial monitor
  React.useEffect(() => {
    serialEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [consoleOutput]);

  const handleEditorChange = (value: string | undefined) => {
    setCode(value ?? '');
  };

  return (
    <div className="code-panel">
      <div className="code-header">
        <span>main.ino</span>
        <div className={`status-indicator`}>
          <div className={`status-dot ${status}`}></div>
          <span style={{ textTransform: 'uppercase' }}>{status}</span>
        </div>
      </div>
      
      <div className="code-editor-container">
        <Editor
          height="100%"
          defaultLanguage="cpp"
          theme="vs-dark"
          value={code}
          onChange={handleEditorChange}
          options={{
            minimap: { enabled: false },
            fontSize: 14,
            padding: { top: 16 },
            readOnly: status === 'running',
            scrollBeyondLastLine: false,
            fontFamily: "'JetBrains Mono', 'Fira Code', 'Courier New', monospace"
          }}
        />
      </div>

      <div className="diagnostics-console">
        <div className="diagnostics-title">
          <span>Compiler / Runtime</span>
          {blinkIntervalMs !== null && <span>D13 transition: {blinkIntervalMs.toFixed(1)} ms</span>}
        </div>
        <pre>{consoleOutput}</pre>
        <div ref={serialEndRef} />
      </div>
    </div>
  );
}
