import {
  disposeSimulator,
  isBlinkStarterDirty,
  openBlinkStarter,
  useSimulatorStore,
  type SimulationStatus,
} from '../store/simulatorStore';

export const ELECTRONICS_ACTIVITY_ID = 'electronics-blink-01';

export interface ElectronicsEngineState {
  runtimeState: SimulationStatus;
  dirty: boolean;
}

export type ElectronicsStateListener = (state: ElectronicsEngineState) => void;

class ElectronicsEngineBridge {
  private disposed = false;

  openStarter(activityId = ELECTRONICS_ACTIVITY_ID): ElectronicsEngineState {
    this.requireActive();
    if (activityId !== ELECTRONICS_ACTIVITY_ID) throw new Error(`Unsupported Electronics activity: ${activityId}`);
    openBlinkStarter();
    return this.snapshot();
  }

  reset(): ElectronicsEngineState {
    return this.openStarter(ELECTRONICS_ACTIVITY_ID);
  }

  snapshot(): ElectronicsEngineState {
    return {
      runtimeState: useSimulatorStore.getState().status,
      dirty: isBlinkStarterDirty(),
    };
  }

  subscribe(listener: ElectronicsStateListener): () => void {
    this.requireActive();
    let previous = this.snapshot();
    return useSimulatorStore.subscribe(() => {
      const next = this.snapshot();
      if (next.runtimeState !== previous.runtimeState || next.dirty !== previous.dirty) {
        previous = next;
        listener(next);
      }
    });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    disposeSimulator();
  }

  private requireActive(): void {
    if (this.disposed) throw new Error('The Electronics Engine has been disposed.');
  }
}

export const electronicsEngine = new ElectronicsEngineBridge();
