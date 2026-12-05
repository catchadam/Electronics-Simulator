export const UNO_BOARD_ID = 'arduino-uno' as const;

export interface CompilerSourceFile {
  path: string;
  content: string;
}

export interface CompileRequest {
  sourceRevision: string;
  files: CompilerSourceFile[];
  board: typeof UNO_BOARD_ID;
}

export interface CompilerDiagnostic {
  severity: 'info' | 'warning' | 'error';
  message: string;
  file?: string;
  line?: number;
  column?: number;
}

export interface FirmwareArtifact {
  format: 'intel-hex';
  board: typeof UNO_BOARD_ID;
  hex: string;
  byteLength: number;
  sha256: string;
  sourceRevision: string;
  toolchainIdentity: string;
}

export interface CompileResult {
  success: boolean;
  artifact?: FirmwareArtifact;
  diagnostics: CompilerDiagnostic[];
  sourceRevision: string;
  toolchainIdentity: string;
}

export interface CompilerProvider {
  compile(request: CompileRequest): Promise<CompileResult>;
}

export async function computeSourceRevision(files: CompilerSourceFile[]): Promise<string> {
  const canonical = [...files]
    .sort((left, right) => left.path.localeCompare(right.path))
    .map((file) => `${file.path}\n${file.content.replace(/\r\n/g, '\n')}`)
    .join('\n---KURIOUS-FILE---\n');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function isCompileResultCurrent(result: CompileResult, currentRevision: string): boolean {
  return result.sourceRevision === currentRevision && result.artifact?.sourceRevision === currentRevision;
}
