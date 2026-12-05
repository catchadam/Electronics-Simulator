export interface CompileEnvironment {
  VITE_KURIOUS_COMPILE_API?: string;
}

export function resolveCompileEndpoint(environment: CompileEnvironment = { VITE_KURIOUS_COMPILE_API: import.meta.env.VITE_KURIOUS_COMPILE_API }): string {
  const base = environment.VITE_KURIOUS_COMPILE_API?.trim();
  return base ? `${base.replace(/\/+$/, '')}/v1/compile` : '/api/compile';
}
