import { describe, expect, it } from 'vitest';
import { computeSourceRevision, isCompileResultCurrent, type CompileResult } from './compiler';

describe('compiler source identity', () => {
  it('is stable across file order and Windows line endings', async () => {
    const left = await computeSourceRevision([
      { path: 'main.ino', content: 'void setup() {}\r\n' },
      { path: 'pins.h', content: '#define LED 13\r\n' },
    ]);
    const right = await computeSourceRevision([
      { path: 'pins.h', content: '#define LED 13\n' },
      { path: 'main.ino', content: 'void setup() {}\n' },
    ]);
    expect(left).toBe(right);
  });

  it('rejects stale compiler results', () => {
    const result = {
      success: true,
      sourceRevision: 'revision-n',
      toolchainIdentity: 'test',
      diagnostics: [],
      artifact: {
        format: 'intel-hex',
        board: 'arduino-uno',
        hex: ':00000001FF',
        byteLength: 0,
        sha256: 'artifact',
        sourceRevision: 'revision-n',
        toolchainIdentity: 'test',
      },
    } satisfies CompileResult;
    expect(isCompileResultCurrent(result, 'revision-n')).toBe(true);
    expect(isCompileResultCurrent(result, 'revision-n-plus-one')).toBe(false);
  });
});
