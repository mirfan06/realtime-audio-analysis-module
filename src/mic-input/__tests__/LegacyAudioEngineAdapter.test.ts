/**
 * Tests for LegacyAudioEngineAdapter - Backward compatibility adapter layer.
 * 
 * These tests verify that the adapter provides the same API and behavior
 * as the existing audio analysis system while using the new architecture.
 */

import { LegacyAudioEngineAdapter, type LegacyAnalysisConfig, type LegacyAudioAnalysisEvent } from '../../audio-routing/LegacyAudioEngineAdapter';
import type { MicInput, MicInputConfig, PCMCallback } from '../../audio-capture/types';

// Mock MicInput implementation for testing
class MockMicInput implements MicInput {
  private running: boolean = false;
  private callback: PCMCallback | null = null;
  private config: MicInputConfig | null = null;

  async start(config: MicInputConfig, onPCM: PCMCallback): Promise<void> {
    if (this.running) {
      throw new Error('Already running');
    }
    this.config = config;
    this.callback = onPCM;
    this.running = true;
  }

  async stop(): Promise<void> {
    this.running = false;
    this.callback = null;
    this.config = null;
  }

  isRunning(): boolean {
    return this.running;
  }

  updateCallback(onPCM: PCMCallback): void {
    this.callback = onPCM;
  }

  // Test helper methods
  simulateAudioData(samples: Float32Array, frameCount: number): void {
    if (this.callback && this.running) {
      this.callback(samples, frameCount);
    }
  }

  getConfig(): MicInputConfig | null {
    return this.config;
  }
}

describe('LegacyAudioEngineAdapter', () => {
  let mockMicInput: MockMicInput;
  let adapter: LegacyAudioEngineAdapter;

  beforeEach(() => {
    mockMicInput = new MockMicInput();
    adapter = new LegacyAudioEngineAdapter(mockMicInput);
  });

  afterEach(async () => {
    if (await adapter.isAnalyzing()) {
      await adapter.stopAnalysis();
    }
  });

  describe('Basic API compatibility', () => {
    test('should provide startAnalysis method', () => {
      expect(typeof adapter.startAnalysis).toBe('function');
    });

    test('should provide stopAnalysis method', () => {
      expect(typeof adapter.stopAnalysis).toBe('function');
    });

    test('should provide isAnalyzing method', () => {
      expect(typeof adapter.isAnalyzing).toBe('function');
    });

    test('should provide getAnalysisConfig method', () => {
      expect(typeof adapter.getAnalysisConfig).toBe('function');
    });

    test('should provide legacy method aliases', () => {
      expect(typeof adapter.start).toBe('function');
      expect(typeof adapter.stop).toBe('function');
      expect(typeof adapter.isRunning).toBe('function');
    });
  });

  describe('Configuration handling', () => {
    test('should start with default configuration', async () => {
      await adapter.startAnalysis();
      
      expect(mockMicInput.isRunning()).toBe(true);
      const config = mockMicInput.getConfig();
      expect(config).toEqual({
        sampleRate: 44100,
        channels: 1,
        bufferSize: 1024
      });
    });

    test('should apply custom configuration', async () => {
      const customConfig: LegacyAnalysisConfig = {
        sampleRate: 48000,
        fftSize: 2048,
        enableTimeData: true
      };

      await adapter.startAnalysis(customConfig);
      
      const config = mockMicInput.getConfig();
      expect(config?.sampleRate).toBe(48000);
      expect(config?.bufferSize).toBe(2048);
    });

    test('should return stored configuration', async () => {
      const customConfig: LegacyAnalysisConfig = {
        sampleRate: 48000,
        fftSize: 2048,
        smoothing: 0.8
      };

      await adapter.startAnalysis(customConfig);
      const retrievedConfig = await adapter.getAnalysisConfig();
      
      expect(retrievedConfig).toEqual(customConfig);
    });
  });

  describe('State management', () => {
    test('should report not analyzing initially', async () => {
      const isAnalyzing = await adapter.isAnalyzing();
      expect(isAnalyzing).toBe(false);
    });

    test('should report analyzing after start', async () => {
      await adapter.startAnalysis();
      const isAnalyzing = await adapter.isAnalyzing();
      expect(isAnalyzing).toBe(true);
    });

    test('should report not analyzing after stop', async () => {
      await adapter.startAnalysis();
      await adapter.stopAnalysis();
      const isAnalyzing = await adapter.isAnalyzing();
      expect(isAnalyzing).toBe(false);
    });

    test('should handle multiple start calls gracefully', async () => {
      await adapter.startAnalysis();
      await adapter.startAnalysis(); // Should not throw
      const isAnalyzing = await adapter.isAnalyzing();
      expect(isAnalyzing).toBe(true);
    });

    test('should handle multiple stop calls gracefully', async () => {
      await adapter.startAnalysis();
      await adapter.stopAnalysis();
      await adapter.stopAnalysis(); // Should not throw
      const isAnalyzing = await adapter.isAnalyzing();
      expect(isAnalyzing).toBe(false);
    });
  });

  describe('Event emission', () => {
    test('should support adding event listeners', () => {
      const listener = jest.fn();
      adapter.addListener(listener);
      expect(adapter.getListenerCount()).toBe(1);
    });

    test('should support removing event listeners', () => {
      const listener = jest.fn();
      adapter.addListener(listener);
      const removed = adapter.removeListener(listener);
      expect(removed).toBe(true);
      expect(adapter.getListenerCount()).toBe(0);
    });

    test('should emit events with correct structure', (done) => {
      const listener = (event: LegacyAudioAnalysisEvent) => {
        expect(event).toHaveProperty('frequencyData');
        expect(event).toHaveProperty('timeData');
        expect(event).toHaveProperty('volume');
        expect(event).toHaveProperty('peak');
        expect(event).toHaveProperty('timestamp');
        expect(event).toHaveProperty('rms');
        expect(event).toHaveProperty('fft');
        
        expect(Array.isArray(event.frequencyData)).toBe(true);
        expect(Array.isArray(event.timeData)).toBe(true);
        expect(typeof event.volume).toBe('number');
        expect(typeof event.peak).toBe('number');
        expect(typeof event.timestamp).toBe('number');
        
        done();
      };

      adapter.addListener(listener);
      
      // Start analysis and simulate audio data
      adapter.startAnalysis().then(() => {
        const testSamples = new Float32Array([0.1, 0.2, 0.3, 0.4]);
        mockMicInput.simulateAudioData(testSamples, 4);
      });
    });
  });

  describe('Advanced configuration methods', () => {
    test('should support setSmoothing', async () => {
      await expect(adapter.setSmoothing(true, 0.8)).resolves.not.toThrow();
    });

    test('should support setFftConfig', async () => {
      await expect(adapter.setFftConfig(2048, 512)).resolves.not.toThrow();
    });

    test('should support setTimeDataConfig', async () => {
      await expect(adapter.setTimeDataConfig(true)).resolves.not.toThrow();
    });
  });

  describe('Legacy method aliases', () => {
    test('start should work like startAnalysis', async () => {
      await adapter.start();
      const isRunning = await adapter.isRunning();
      expect(isRunning).toBe(true);
    });

    test('stop should work like stopAnalysis', async () => {
      await adapter.start();
      await adapter.stop();
      const isRunning = await adapter.isRunning();
      expect(isRunning).toBe(false);
    });

    test('isRunning should work like isAnalyzing', async () => {
      await adapter.startAnalysis();
      const isRunning = await adapter.isRunning();
      const isAnalyzing = await adapter.isAnalyzing();
      expect(isRunning).toBe(isAnalyzing);
    });
  });

  describe('Error handling', () => {
    test('should handle MicInput start errors', async () => {
      // Mock MicInput to throw error
      jest.spyOn(mockMicInput, 'start').mockRejectedValueOnce(new Error('Permission denied'));
      
      await expect(adapter.startAnalysis()).rejects.toThrow('Permission denied');
      const isAnalyzing = await adapter.isAnalyzing();
      expect(isAnalyzing).toBe(false);
    });

    test('should handle listener errors gracefully', (done) => {
      const errorListener = () => {
        throw new Error('Listener error');
      };
      const goodListener = (event: LegacyAudioAnalysisEvent) => {
        // This should still be called despite the error in errorListener
        expect(event).toBeDefined();
        done();
      };

      adapter.addListener(errorListener);
      adapter.addListener(goodListener);
      
      adapter.startAnalysis().then(() => {
        const testSamples = new Float32Array([0.1, 0.2, 0.3, 0.4]);
        mockMicInput.simulateAudioData(testSamples, 4);
      });
    });
  });

  describe('Statistics and debugging', () => {
    test('should provide stats', () => {
      const stats = adapter.getStats();
      expect(stats).toHaveProperty('isRunning');
      expect(stats).toHaveProperty('listenerCount');
      expect(stats).toHaveProperty('consumerCount');
      expect(stats).toHaveProperty('latestRMS');
      expect(stats).toHaveProperty('latestPeak');
    });

    test('should update stats correctly', async () => {
      const listener = jest.fn();
      adapter.addListener(listener);
      await adapter.startAnalysis();
      
      const stats = adapter.getStats();
      expect(stats.isRunning).toBe(true);
      expect(stats.listenerCount).toBe(1);
      expect(stats.consumerCount).toBeGreaterThan(0);
    });
  });
});