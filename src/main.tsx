import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { installPracticeEngineAdapter } from './kurious/practice-engine-adapter';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

installPracticeEngineAdapter();
