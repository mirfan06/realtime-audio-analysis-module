/**
 * RealtimeAudioAnalyzerRefactored - Updated React Native module using new architecture.
 * 
 * This module provides the same API as the existing RealtimeAudioAnalyzer but uses
 * the new MicInput + AudioDispatcher architecture internally through the
 * LegacyAudioEngineAdapter.
 * 
 * Requirements: 8.3 - Update React Native bridge to use new architecture
 */

import { LegacyAudioEngineAdapter, type LegacyAnalysisConfig, type LegacyAudioAnalysisEvent } from './mic-input';
import { createMicInput, isMicInputSupported } from './mic-input/MicInputFactory';

/**
 * Event emitter for backward compatibility with existing event-based API.
 */
class RefactoredEventEmitter {
  private adapter: LegacyAudioEngineAdapter;
  private listeners: Map<string, Set<(event: any) => void>> = new Map();

  constructor(adapter: LegacyAudioEngineAdapter) {
    this.adapter = adapter;
    
    // Forward adapter events to React Native event system
    this.adapter.addListener((event: LegacyAudioAnalysisEvent) => {
      this.emit('RealtimeAudioAnalyzer:onData', event);
      this.emit('AudioAnalysisData', event); // Legacy event name
    });
  }

  addListener(eventName: string, listener: (event: any) => void): { remove: () => void } {
    if (!this.listeners.has(eventName)) {
      this.listeners.set(eventName, new Set());
    }
    
    this.listeners.get(eventName)!.add(listener);
    
    return {
      remove: () => {
        const eventListeners = this.listeners.get(eventName);
        if (eventListeners) {
          eventListeners.delete(listener);
          if (eventListeners.size === 0) {
            this.listeners.delete(eventName);
          }
        }
      }
    };
  }

  removeAllListeners(eventName?: string): void {
    if (eventName) {
      this.listeners.delete(eventName);
    } else {
      this.listeners.clear();
    }
  }

  private emit(eventName: string, event: any): void {
    const eventListeners = this.listeners.get(eventName);
    if (eventListeners) {
      Array.from(eventListeners).forEach(listener => {
        try {
          listener(event);
        } catch (error) {
          console.error(`Error in event listener for ${eventName}:`, error);
        }
      });
    }
  }
}

/**
 * Create the refactored RealtimeAudioAnalyzer module.
 */
function createRefactoredModule() {
  // Check if MicInput is supported on this platform
  if (!isMicInputSupported()) {
    throw new Error('MicInput is not supported on this platform');
  }

  // Create MicInput and adapter
  const micInput = createMicInput();
  const adapter = new LegacyAudioEngineAdapter(micInput);
  const eventEmitter = new RefactoredEventEmitter(adapter);

  return {
    // Core methods - delegate to adapter
    async startAnalysis(config: LegacyAnalysisConfig = {}): Promise<void> {
      return adapter.startAnalysis(config);
    },

    async stopAnalysis(): Promise<void> {
      return adapter.stopAnalysis();
    },

    async isAnalyzing(): Promise<boolean> {
      return adapter.isAnalyzing();
    },

    async getAnalysisConfig(): Promise<LegacyAnalysisConfig> {
      return adapter.getAnalysisConfig();
    },

    // Advanced configuration methods
    async setSmoothing(enabled: boolean, factor: number): Promise<void> {
      return adapter.setSmoothing(enabled, factor);
    },

    async setFftConfig(fftSize: number, downsampleBins: number): Promise<void> {
      return adapter.setFftConfig(fftSize, downsampleBins);
    },

    async setTimeDataConfig(enabled: boolean): Promise<void> {
      return adapter.setTimeDataConfig(enabled);
    },

    // Legacy method aliases
    async start(config: LegacyAnalysisConfig = {}): Promise<void> {
      return adapter.start(config);
    },

    async stop(): Promise<void> {
      return adapter.stop();
    },

    async isRunning(): Promise<boolean> {
      return adapter.isAnalyzing();
    },

    // Event emitter API
    addListener(eventName: string, listener: (event: any) => void) {
      return eventEmitter.addListener(eventName, listener);
    },

    removeAllListeners(eventName?: string): void {
      eventEmitter.removeAllListeners(eventName);
    },

    removeListeners(eventName?: string): void {
      // Alias for removeAllListeners for backward compatibility
      eventEmitter.removeAllListeners(eventName);
    },

    // Direct event subscription (recommended)
    onData(listener: (event: LegacyAudioAnalysisEvent) => void) {
      return eventEmitter.addListener('RealtimeAudioAnalyzer:onData', listener);
    },

    // Adapter access for advanced usage
    getAdapter(): LegacyAudioEngineAdapter {
      return adapter;
    },

    // Statistics and debugging
    getStats() {
      return adapter.getStats();
    }
  };
}

// Export the refactored module
export const RealtimeAudioAnalyzerRefactored = createRefactoredModule();

// Export types for TypeScript users
export type { LegacyAnalysisConfig as AnalysisConfig, LegacyAudioAnalysisEvent as AudioAnalysisEvent };

// Default export for backward compatibility
export default RealtimeAudioAnalyzerRefactored;