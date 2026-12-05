import { computeSourceRevision, type CompileRequest, type CompileResult, type CompilerDiagnostic, type CompilerProvider } from '../domain/compiler';
import { resolveCompileEndpoint } from './environment';

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function diagnostics(value: unknown): CompilerDiagnostic[] {
  if (!Array.isArray(value)) throw new Error('Compile service returned invalid diagnostics.');
  return value.map((item) => {
    if (!record(item) || !['info', 'warning', 'error'].includes(String(item.severity)) || typeof item.message !== 'string') {
      throw new Error('Compile service returned invalid diagnostics.');
    }
    return {
      severity: item.severity as CompilerDiagnostic['severity'],
      message: item.message,
      ...(typeof item.file === 'string' ? { file: item.file } : {}),
      ...(typeof item.line === 'number' ? { line: item.line } : {}),
      ...(typeof item.column === 'number' ? { column: item.column } : {}),
    };
  });
}

export class LocalArduinoCliCompilerProvider implements CompilerProvider {
  constructor(private readonly endpoint = resolveCompileEndpoint()) {}

  async compile(request: CompileRequest): Promise<CompileResult> {
    const failure = (message: string): CompileResult => ({
      success: false, sourceRevision: request.sourceRevision,
      toolchainIdentity: 'Arduino Uno toolchain unavailable',
      diagnostics: [{ severity: 'error', message }],
    });
    const remote = this.endpoint !== '/api/compile';
    let body: unknown = request;
    let serviceRevision = request.sourceRevision;
    if (remote) {
      const main = request.files.find((file) => file.path === 'main.ino');
      if (request.board !== 'arduino-uno' || !main || request.files.length !== 1) {
        return failure('Arduino Uno compilation requires a single main.ino file.');
      }
      if (await computeSourceRevision(request.files) !== request.sourceRevision) {
        return failure('Source revision mismatch. Compile request was rejected.');
      }
      // The service hashes text; Electronics hashes the file manifest.
      // Validate both before mapping back to the domain revision.
      serviceRevision = await sha256(main.content);
      body = { target: 'arduino-uno', source: main.content, sourceRevision: serviceRevision };
    }
    let response: Response;
    try {
      response = await fetch(this.endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
    } catch {
      return failure('Compile service is unavailable. Please try again.');
    }
    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      return failure('Compile service returned an unreadable response. Please try again.');
    }
    try {
      if (!record(payload) || typeof payload.success !== 'boolean') {
        return failure(response.status === 429 ? 'Compile service is busy. Please try again shortly.'
          : 'Compile service could not complete the request. Please try again.');
      }
      const returnedRevision = typeof payload.sourceRevision === 'string'
        ? payload.sourceRevision.replace(/^sha256:/i, '').toLowerCase() : '';
      if (returnedRevision !== serviceRevision.toLowerCase()) {
        return failure('Compiler response does not match the requested source.');
      }
      const mappedDiagnostics = diagnostics(payload.diagnostics);
      if (!remote) {
        if (!response.ok && payload.success) return failure('Compile service could not complete the request.');
        return { ...payload, diagnostics: mappedDiagnostics } as unknown as CompileResult;
      }
      const toolchain = payload.toolchain;
      if (payload.target !== request.board || !record(toolchain) ||
          !['arduinoCli', 'core', 'fqbn'].every((key) => typeof toolchain[key] === 'string')) {
        return failure('Compile service returned an incomplete response.');
      }
      const toolchainIdentity = `arduino-cli@${toolchain.arduinoCli}|${toolchain.core}|${toolchain.fqbn}`;
      if (!payload.success) {
        return {
          success: false, sourceRevision: request.sourceRevision, toolchainIdentity,
          diagnostics: mappedDiagnostics.length ? mappedDiagnostics : [{ severity: 'error', message: payload.failureKind === 'timeout'
            ? 'Compilation timed out. Please try again.' : 'Compilation failed.' }],
        };
      }
      const artifact = payload.artifact;
      if (!response.ok || !record(artifact) || artifact.format !== 'intel-hex' ||
          typeof artifact.hex !== 'string' || !artifact.hex.startsWith(':') ||
          typeof artifact.sizeBytes !== 'number' || !Number.isSafeInteger(artifact.sizeBytes) || artifact.sizeBytes < 0) {
        return failure('Compile service returned invalid firmware.');
      }
      return {
        success: true, sourceRevision: request.sourceRevision, toolchainIdentity, diagnostics: mappedDiagnostics,
        artifact: {
          format: 'intel-hex', board: request.board, hex: artifact.hex,
          byteLength: artifact.sizeBytes, sha256: await sha256(artifact.hex),
          sourceRevision: request.sourceRevision, toolchainIdentity,
        },
      };
    } catch {
      return failure('Compile service returned an invalid response. Please try again.');
    }
  }
}
