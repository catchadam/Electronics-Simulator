import {ELECTRONICS_ACTIVITY_ID, electronicsEngine, type ElectronicsEngineState} from './electronics-engine-bridge';

const PROTOCOL = 'kurious.practice.engine/v1';
const ENGINE = 'electronics';
const MAX_MESSAGE_BYTES = 32 * 1024;
const HOST_OPERATIONS = new Set(['INIT', 'OPEN_ACTIVITY', 'RESET', 'REQUEST_STATE', 'DISPOSE']);

interface HostMessage {
  protocol: typeof PROTOCOL;
  messageId: string;
  engine: typeof ENGINE;
  operation: 'INIT' | 'OPEN_ACTIVITY' | 'RESET' | 'REQUEST_STATE' | 'DISPOSE';
  activityId: string | null;
  payload: Record<string, unknown>;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function messageSize(value: unknown): number {
  try {
    return new TextEncoder().encode(JSON.stringify(value)).byteLength;
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

function resolveHostOrigin(): string | null {
  if (window.parent === window) return null;
  const requestedOrigin = new URLSearchParams(window.location.search).get('hostOrigin');
  if (!requestedOrigin) return null;
  try {
    const normalized = new URL(requestedOrigin).origin;
    return normalized === requestedOrigin ? normalized : null;
  } catch {
    return null;
  }
}

function validHostMessage(value: unknown): value is HostMessage {
  if (!isObject(value) || messageSize(value) > MAX_MESSAGE_BYTES) return false;
  if (value.protocol !== PROTOCOL || value.engine !== ENGINE || !HOST_OPERATIONS.has(String(value.operation))) return false;
  if (typeof value.messageId !== 'string' || !/^[a-z0-9:_-]{1,96}$/i.test(value.messageId)) return false;
  if (value.activityId !== null && (typeof value.activityId !== 'string' || value.activityId.length > 96)) return false;
  if (!isObject(value.payload)) return false;
  if (value.operation === 'INIT') return typeof value.payload.hostVersion === 'string' && value.payload.hostVersion.length <= 32;
  if (value.operation === 'DISPOSE') return ['back', 'switch', 'shutdown'].includes(String(value.payload.reason));
  return Object.keys(value.payload).length === 0;
}

export function installPracticeEngineAdapter(): {embedded: boolean; dispose(): void} {
  const hostOrigin = resolveHostOrigin();
  if (!hostOrigin) return {embedded: false, dispose: () => undefined};

  let sequence = 0;
  let initialized = false;
  let disposed = false;
  let unsubscribe: (() => void) | null = null;
  let previousState: ElectronicsEngineState | null = null;

  const post = (
    operation: 'READY' | 'ACTIVITY_OPENED' | 'STATE' | 'DIRTY_STATE' | 'RUNTIME_STATE' | 'ERROR' | 'DISPOSED',
    activityId: string | null,
    payload: Record<string, unknown> = {},
    replyTo?: string,
  ) => {
    window.parent.postMessage({
      protocol: PROTOCOL,
      messageId: `electronics:${Date.now()}:${++sequence}`,
      ...(replyTo ? {replyTo} : {}),
      engine: ENGINE,
      operation,
      activityId,
      payload,
    }, hostOrigin);
  };

  const sendState = (state: ElectronicsEngineState, replyTo?: string) => {
    post('STATE', ELECTRONICS_ACTIVITY_ID, {
      runtimeState: state.runtimeState,
      dirty: state.dirty,
    }, replyTo);
  };

  const observeState = () => {
    unsubscribe = electronicsEngine.subscribe((state) => {
      if (!previousState || state.runtimeState !== previousState.runtimeState) {
        post('RUNTIME_STATE', ELECTRONICS_ACTIVITY_ID, {state: state.runtimeState});
      }
      if (!previousState || state.dirty !== previousState.dirty) {
        post('DIRTY_STATE', ELECTRONICS_ACTIVITY_ID, {dirty: state.dirty});
      }
      previousState = state;
    });
  };

  const openActivity = (request: HostMessage) => {
    if (request.activityId !== ELECTRONICS_ACTIVITY_ID) throw new Error(`Unsupported Electronics activity: ${request.activityId}`);
    const state = electronicsEngine.openStarter(request.activityId);
    previousState = state;
    post('ACTIVITY_OPENED', ELECTRONICS_ACTIVITY_ID, {}, request.messageId);
    sendState(state);
  };

  const sendError = (request: HostMessage, error: unknown) => {
    console.error('[Electronics Practice Engine]', error);
    post('ERROR', request.activityId, {
      code: 'ELECTRONICS_ENGINE_REQUEST_FAILED',
      message: error instanceof Error ? error.message.slice(0, 500) : 'The Electronics Engine could not complete the request.',
      recoverable: request.operation !== 'DISPOSE',
    }, request.messageId);
  };

  const onMessage = (event: MessageEvent) => {
    if (disposed || event.origin !== hostOrigin || event.source !== window.parent || !validHostMessage(event.data)) return;
    const request = event.data;
    try {
      switch (request.operation) {
        case 'INIT':
          if (!initialized) {
            observeState();
            initialized = true;
          }
          post('READY', null, {
            capabilities: {
              reset: true,
              run: true,
              stop: true,
              importProject: false,
              exportProject: false,
              simulation: true,
              compile: true,
            },
          }, request.messageId);
          break;
        case 'OPEN_ACTIVITY':
        case 'RESET':
          if (!initialized) throw new Error('Electronics Engine has not been initialized.');
          openActivity(request);
          break;
        case 'REQUEST_STATE':
          sendState(electronicsEngine.snapshot(), request.messageId);
          break;
        case 'DISPOSE':
          unsubscribe?.();
          unsubscribe = null;
          electronicsEngine.dispose();
          post('DISPOSED', ELECTRONICS_ACTIVITY_ID, {}, request.messageId);
          disposed = true;
          window.removeEventListener('message', onMessage);
          break;
      }
    } catch (error) {
      sendError(request, error);
    }
  };

  window.addEventListener('message', onMessage);
  return {
    embedded: true,
    dispose: () => {
      disposed = true;
      unsubscribe?.();
      window.removeEventListener('message', onMessage);
    },
  };
}
