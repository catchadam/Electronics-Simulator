import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

interface SourceFile {
  path: string;
  content: string;
}

interface CompilePayload {
  sourceRevision?: string;
  board?: string;
  files?: SourceFile[];
}

const TOOLCHAIN_IDENTITY = 'arduino-cli@1.2.0|arduino:avr@1.8.7|arduino:avr:uno|avr-gcc@7.3.0-atmel3.6.1-arduino7';
const BODY_LIMIT = 512 * 1024;

function canonicalSource(files: SourceFile[]): string {
  return [...files]
    .sort((left, right) => left.path.localeCompare(right.path))
    .map((file) => `${file.path}\n${file.content.replace(/\r\n/g, '\n')}`)
    .join('\n---KURIOUS-FILE---\n');
}

function sourceRevision(files: SourceFile[]): string {
  return createHash('sha256').update(canonicalSource(files)).digest('hex');
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  response.statusCode = status;
  response.setHeader('Content-Type', 'application/json');
  response.end(JSON.stringify(body));
}

async function readJson(request: IncomingMessage): Promise<CompilePayload> {
  const chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    length += buffer.length;
    if (length > BODY_LIMIT) throw new Error('Compile request is too large.');
    chunks.push(buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as CompilePayload;
}

function safeSketchFile(filePath: string): string {
  const name = path.basename(filePath);
  if (!/^[a-z0-9_.-]+\.(ino|h|hpp|c|cpp)$/i.test(name)) {
    throw new Error(`Unsupported sketch file name: ${filePath}`);
  }
  return name === 'main.ino' ? 'sketch.ino' : name;
}

function runCli(executable: string, args: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, { windowsHide: true, shell: false });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => { stdout += chunk; });
    child.stderr.on('data', (chunk: string) => { stderr += chunk; });
    child.on('error', reject);
    child.on('close', (code) => resolve({ code: code ?? -1, stdout, stderr }));
  });
}

function diagnostics(output: string, success: boolean) {
  const parsed = output.split(/\r?\n/).filter(Boolean).map((line) => {
    const match = line.match(/^(.+?):(\d+):(\d+):\s+(warning|error):\s+(.+)$/i);
    if (!match) return { severity: success ? 'info' as const : 'error' as const, message: line };
    return {
      severity: match[4].toLowerCase() === 'warning' ? 'warning' as const : 'error' as const,
      message: match[5],
      file: path.basename(match[1]),
      line: Number(match[2]),
      column: Number(match[3]),
    };
  });
  return parsed.length ? parsed : [{ severity: success ? 'info' as const : 'error' as const, message: success ? 'Compilation succeeded.' : 'Compilation failed.' }];
}

function hexDataBytes(hex: string): number {
  return hex.split(/\r?\n/).reduce((total, line) => line.slice(7, 9) === '00' ? total + Number.parseInt(line.slice(1, 3), 16) : total, 0);
}

async function compile(request: IncomingMessage, response: ServerResponse): Promise<void> {
  let workRoot = '';
  try {
    const payload = await readJson(request);
    if (payload.board !== 'arduino-uno') throw new Error('Only the Arduino Uno target is supported in this vertical slice.');
    if (!payload.files?.length || !payload.files.some((file) => file.path === 'main.ino')) throw new Error('main.ino is required.');
    if (payload.files.length > 12) throw new Error('Too many sketch files.');
    const revision = sourceRevision(payload.files);
    if (payload.sourceRevision !== revision) throw new Error('Source revision mismatch. Compile request was rejected.');

    workRoot = await mkdtemp(path.join(tmpdir(), 'kurious-uno-'));
    const sketchDir = path.join(workRoot, 'sketch');
    const outputDir = path.join(workRoot, 'output');
    await mkdir(sketchDir);
    await mkdir(outputDir);
    await Promise.all(payload.files.map((file) => writeFile(path.join(sketchDir, safeSketchFile(file.path)), file.content, 'utf8')));

    const cli = process.env.ARDUINO_CLI_PATH || 'arduino-cli';
    const result = await runCli(cli, ['compile', '--fqbn', 'arduino:avr:uno', '--output-dir', outputDir, sketchDir]);
    const combinedOutput = [result.stdout, result.stderr].filter(Boolean).join('\n').trim();
    if (result.code !== 0) {
      sendJson(response, 422, {
        success: false,
        sourceRevision: revision,
        toolchainIdentity: TOOLCHAIN_IDENTITY,
        diagnostics: diagnostics(combinedOutput, false),
      });
      return;
    }

    const files = await readdir(outputDir);
    const hexName = files.find((name) => name.endsWith('.hex') && !name.includes('with_bootloader'));
    if (!hexName) throw new Error('Arduino CLI completed without producing an application HEX file.');
    const hex = await readFile(path.join(outputDir, hexName), 'utf8');
    sendJson(response, 200, {
      success: true,
      sourceRevision: revision,
      toolchainIdentity: TOOLCHAIN_IDENTITY,
      diagnostics: diagnostics(combinedOutput, true),
      artifact: {
        format: 'intel-hex',
        board: 'arduino-uno',
        hex,
        byteLength: hexDataBytes(hex),
        sha256: createHash('sha256').update(hex).digest('hex'),
        sourceRevision: revision,
        toolchainIdentity: TOOLCHAIN_IDENTITY,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown compiler error.';
    sendJson(response, 500, {
      success: false,
      sourceRevision: '',
      toolchainIdentity: TOOLCHAIN_IDENTITY,
      diagnostics: [{ severity: 'error', message }],
      error: message,
    });
  } finally {
    if (workRoot) await rm(workRoot, { recursive: true, force: true });
  }
}

export function localArduinoCompilerPlugin(): Plugin {
  return {
    name: 'kurious-local-arduino-compiler',
    configureServer(server) {
      server.middlewares.use('/api/compile', (request, response, next) => {
        if (request.method !== 'POST') {
          if (request.method === 'OPTIONS') {
            response.statusCode = 204;
            response.end();
            return;
          }
          next();
          return;
        }
        void compile(request, response);
      });
    },
  };
}
