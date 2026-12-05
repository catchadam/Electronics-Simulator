import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { computeSourceRevision, isCompileResultCurrent, type CompileRequest } from '../domain/compiler';
import { LocalArduinoCliCompilerProvider } from './LocalArduinoCliCompilerProvider';
import { resolveCompileEndpoint } from './environment';

const endpoint = 'https://compiler.example/v1/compile';
const source = 'void setup() {}\r\nvoid loop() {}';
const hash = (text: string) => createHash('sha256').update(text).digest('hex');
const hex = ':00000001FF\n';
const toolchain = { arduinoCli: '1.2.0', core: 'arduino:avr@1.8.7', fqbn: 'arduino:avr:uno' };
const payload = {
  success: true, target: 'arduino-uno', sourceRevision: hash(source), toolchain,
  artifact: { format: 'intel-hex', hex, sizeBytes: 924 }, diagnostics: [], timing: { compileMs: 100 },
};
async function request(): Promise<CompileRequest> {
  const files = [{ path: 'main.ino', content: source }];
  return { board: 'arduino-uno', files, sourceRevision: await computeSourceRevision(files) };
}
function respond(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), { status });
}
afterEach(() => vi.unstubAllGlobals());

describe('compile endpoint', () => {
  it('selects the same-origin default and configured bases', () => {
    expect(resolveCompileEndpoint({})).toBe('/api/compile');
    expect(resolveCompileEndpoint({ VITE_KURIOUS_COMPILE_API: 'https://staging.example/' })).toBe('https://staging.example/v1/compile');
  });
});

describe('Electronics compile-service adapter', () => {
  it('maps main.ino, verifies the service hash, and preserves domain firmware identity', async () => {
    const fetchMock = vi.fn(async () => respond(payload));
    vi.stubGlobal('fetch', fetchMock);
    const input = await request();
    const result = await new LocalArduinoCliCompilerProvider(endpoint).compile(input);
    expect(fetchMock).toHaveBeenCalledWith(endpoint, expect.objectContaining({
      method: 'POST', body: JSON.stringify({ target: 'arduino-uno', source, sourceRevision: hash(source) }),
    }));
    expect(result.artifact).toEqual({
      format: 'intel-hex', board: 'arduino-uno', hex, byteLength: 924,
      sha256: hash(hex), sourceRevision: input.sourceRevision,
      toolchainIdentity: 'arduino-cli@1.2.0|arduino:avr@1.8.7|arduino:avr:uno',
    });
    expect(isCompileResultCurrent(result, input.sourceRevision)).toBe(true);
    expect(isCompileResultCurrent(result, 'edited')).toBe(false);
  });

  it('rejects mismatched returned source revisions', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => respond({ ...payload, sourceRevision: 'stale' })));
    const result = await new LocalArduinoCliCompilerProvider(endpoint).compile(await request());
    expect(result.success).toBe(false);
    expect(result.artifact).toBeUndefined();
    expect(result.diagnostics[0].message).toContain('does not match');
  });

  it('rejects invalid input revisions and additional files without sending them', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const input = await request();
    const provider = new LocalArduinoCliCompilerProvider(endpoint);
    expect((await provider.compile({ ...input, sourceRevision: 'stale' })).success).toBe(false);
    expect((await provider.compile({ ...input, files: [...input.files, { path: 'extra.h', content: '' }] })).success).toBe(false);
    expect((await provider.compile({ ...input, files: [] })).success).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('maps structured compiler failure diagnostics', async () => {
    const diagnostic = { severity: 'error', message: 'Expected semicolon.', file: 'main.ino', line: 2, column: 3 };
    vi.stubGlobal('fetch', vi.fn(async () => respond({ ...payload, success: false, artifact: undefined,
      failureKind: 'compiler', diagnostics: [diagnostic] }, 422)));
    const input = await request();
    const result = await new LocalArduinoCliCompilerProvider(endpoint).compile(input);
    expect(result).toMatchObject({ success: false, sourceRevision: input.sourceRevision, diagnostics: [diagnostic] });
    expect(result.artifact).toBeUndefined();
  });

  it.each(['<html>Unavailable</html>', '{broken'])('handles unreadable responses without parser errors: %s', async (body) => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(body, { status: 502 })));
    const result = await new LocalArduinoCliCompilerProvider(endpoint).compile(await request());
    expect(result.diagnostics[0].message).toBe('Compile service returned an unreadable response. Please try again.');
    expect(result.success).toBe(false);
  });

  it('handles network failures without leaking details', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('private network details'); }));
    const result = await new LocalArduinoCliCompilerProvider(endpoint).compile(await request());
    expect(result.diagnostics[0].message).toBe('Compile service is unavailable. Please try again.');
  });

  it('rejects incomplete artifacts and invalid diagnostics', async () => {
    for (const invalid of [{ ...payload, artifact: { ...payload.artifact, sizeBytes: -1 } },
      { ...payload, diagnostics: [{ severity: 'unknown', message: 'bad' }] }]) {
      vi.stubGlobal('fetch', vi.fn(async () => respond(invalid)));
      const result = await new LocalArduinoCliCompilerProvider(endpoint).compile(await request());
      expect(result.success).toBe(false);
      expect(result.artifact).toBeUndefined();
    }
  });

  it('preserves the local Vite request and result contract', async () => {
    const input = await request();
    const local = { success: true, sourceRevision: input.sourceRevision, toolchainIdentity: 'local', diagnostics: [],
      artifact: { format: 'intel-hex', board: input.board, hex, byteLength: 0, sha256: hash(hex),
        sourceRevision: input.sourceRevision, toolchainIdentity: 'local' } };
    const fetchMock = vi.fn(async () => respond(local));
    vi.stubGlobal('fetch', fetchMock);
    expect(await new LocalArduinoCliCompilerProvider('/api/compile').compile(input)).toEqual(local);
    expect(fetchMock).toHaveBeenCalledWith('/api/compile', expect.objectContaining({ body: JSON.stringify(input) }));
  });
});
