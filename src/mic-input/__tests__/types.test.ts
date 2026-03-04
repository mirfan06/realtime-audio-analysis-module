/**
 * Unit tests for MicInput types and interfaces
 */

import * as MicInputTypes from '../types';

type MicInputConfig = MicInputTypes.MicInputConfig;
type MicInput = MicInputTypes.MicInput;
type PCMCallback = MicInputTypes.PCMCallback;

describe('MicInput Types', () => {
  describe('MicInputConfig', () => {
    it('should define the correct interface structure', () => {
      const config: MicInputConfig = {
        sampleRate: 44100,
        channels: 1,
        bufferSize: 1024
      };

      expect(config.sampleRate).toBe(44100);
      expect(config.channels).toBe(1);
      expect(config.bufferSize).toBe(1024);
    });
  });

  describe('PCMCallback', () => {
    it('should define the correct callback signature', () => {
      const callback: PCMCallback = (samples: Float32Array, frameCount: number) => {
        expect(samples).toBeInstanceOf(Float32Array);
        expect(typeof frameCount).toBe('number');
      };

      const testSamples = new Float32Array([0.1, 0.2, 0.3]);
      callback(testSamples, 3);
    });
  });
});

describe('MicInput Interface Compliance', () => {
  // Mock implementation for testing interface compliance
  class MockMicInput implements MicInput {
    private running = false;
    private callback?: PCMCallback;

    async start(config: MicInputConfig, onPCM: PCMCallback): Promise<void> {
      if (this.running) {
        throw new Error('Already running');
      }
      this.running = true;
      this.callback = onPCM;
    }

    async stop(): Promise<void> {
      this.running = false;
      this.callback = undefined;
    }

    isRunning(): boolean {
      return this.running;
    }

    updateCallback(onPCM: PCMCallback): void {
      this.callback = onPCM;
    }

    // Test helper to simulate audio data
    simulateAudioData(samples: Float32Array, frameCount: number): void {
      if (this.callback) {
        this.callback(samples, frameCount);
      }
    }
  }

  let mockMicInput: MockMicInput;

  beforeEach(() => {
    mockMicInput = new MockMicInput();
  });

  it('should implement all required methods', () => {
    expect(typeof mockMicInput.start).toBe('function');
    expect(typeof mockMicInput.stop).toBe('function');
    expect(typeof mockMicInput.isRunning).toBe('function');
    expect(typeof mockMicInput.updateCallback).toBe('function');
  });

  it('should handle start/stop lifecycle correctly', async () => {
    expect(mockMicInput.isRunning()).toBe(false);

    const config: MicInputConfig = {
      sampleRate: 44100,
      channels: 1,
      bufferSize: 1024
    };

    const callback: PCMCallback = jest.fn();

    await mockMicInput.start(config, callback);
    expect(mockMicInput.isRunning()).toBe(true);

    await mockMicInput.stop();
    expect(mockMicInput.isRunning()).toBe(false);
  });

  it('should throw error when starting while already running', async () => {
    const config: MicInputConfig = {
      sampleRate: 44100,
      channels: 1,
      bufferSize: 1024
    };

    const callback: PCMCallback = jest.fn();

    await mockMicInput.start(config, callback);

    await expect(mockMicInput.start(config, callback)).rejects.toThrow();
  });

  it('should invoke callback with correct parameters', async () => {
    const config: MicInputConfig = {
      sampleRate: 44100,
      channels: 1,
      bufferSize: 1024
    };

    const callback: PCMCallback = jest.fn();

    await mockMicInput.start(config, callback);

    const testSamples = new Float32Array([0.1, 0.2, 0.3]);
    mockMicInput.simulateAudioData(testSamples, 3);

    expect(callback).toHaveBeenCalledWith(testSamples, 3);
  });

  it('should allow callback updates', async () => {
    const config: MicInputConfig = {
      sampleRate: 44100,
      channels: 1,
      bufferSize: 1024
    };

    const callback1: PCMCallback = jest.fn();
    const callback2: PCMCallback = jest.fn();

    await mockMicInput.start(config, callback1);

    const testSamples = new Float32Array([0.1, 0.2, 0.3]);
    mockMicInput.simulateAudioData(testSamples, 3);

    expect(callback1).toHaveBeenCalledWith(testSamples, 3);
    expect(callback2).not.toHaveBeenCalled();

    // Update callback
    mockMicInput.updateCallback(callback2);
    mockMicInput.simulateAudioData(testSamples, 3);

    expect(callback1).toHaveBeenCalledTimes(1);
    expect(callback2).toHaveBeenCalledWith(testSamples, 3);
  });
});