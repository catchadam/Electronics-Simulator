import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { localArduinoCompilerPlugin } from './dev/localArduinoCompilerPlugin';

export default defineConfig({
  plugins: [react(), localArduinoCompilerPlugin()],
  server: {
    host: '127.0.0.1',
    port: 8602,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 8602,
    strictPort: true,
  },
});
