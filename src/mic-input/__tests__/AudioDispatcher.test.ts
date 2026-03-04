/**
 * AudioDispatcher integration tests.
 * 
 * Tests the integration between AudioDispatcher and MicInput to ensure
 * proper callback routing and consumer management.
 */

import { AudioDispatcher } from '../../audio-routing/AudioDispatcher';
import { MicInput, MicInputConfig, PCMCallback } from '../../audio-capture/types';
import { AudioConsumer } from '../../dsp-processors/types';

// Mock MicInput implementation for testing
class MockMicInput implements MicInput {
  private running = false;
  private callback: PCMCallback | null = null;

  async start(config: MicInputConfig, onPCM: PCMCallback): Promise<void> {
    this.callback = onPCM;
    this.running = true;
  }

  async stop(): Promise<void> {
    this.running = false;
    this.callback = null;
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

// Mock AudioConsumer for testing
class MockAudioConsumer implements AudioConsumer {
  public receivedSamples: Float32Array[] = [];
  public receivedFrameCounts: number[] = [];
  public shouldThrowError = false;

  onAudioData(samples: Float32Array, frameCount: number): void {
    if (this.shouldThrowError) {
      throw new Error('Mock consumer error');
    }
    this.receivedSamples.push(new Float32Array(samples));
    this.receivedFrameCounts.push(frameCount);
  }

  reset(): void {
    this.receivedSamples = [];
    this.receivedFrameCounts = [];
    this.shouldThrowError = false;
  }
}

describe('AudioDispatcher Integration', () => {
  let mockMicInput: MockMicInput;
  let audioDispatcher: AudioDispatcher;
  let mockConsumer1: MockAudioConsumer;
  let mockConsumer2: MockAudioConsumer;

  beforeEach(() => {
    mockMicInput = new MockMicInput();
    audioDispatcher = new AudioDispatcher(mockMicInput);
    mockConsumer1 = new MockAudioConsumer();
    mockConsumer2 = new MockAudioConsumer();
  });

  describe('MicInput Integration', () => {
    it('should connect to MicInput with single callback', async () => {
      const config: MicInputConfig = {
        sampleRate: 44100,
        channels: 1,
        bufferSize: 1024
      };

      await audioDispatcher.start(config);

      expect(mockMicInput.isRunning()).toBe(true);
      expect(audioDispatcher.isRunning()).toBe(true);
    });

    it('should forward PCM data from MicInput to consumers', async () => {
      audioDispatcher.addConsumer(mockConsumer1);
      audioDispatcher.addConsumer(mockConsumer2);

      const config: MicInputConfig = {
        sampleRate: 44100,
        channels: 1,
        bufferSize: 512
      };

      await audioDispatcher.start(config);

      // Simulate audio data from MicInput
      const testSamples = new Float32Array([0.1, 0.2, 0.3, 0.4]);
      const frameCount = 4;

      mockMicInput.simulateAudioData(testSamples, frameCount);

      // Verify both consumers received the data
      expect(mockConsumer1.receivedSamples).toHaveLength(1);
      expect(mockConsumer2.receivedSamples).toHaveLength(1);
      
      expect(mockConsumer1.receivedFrameCounts[0]).toBe(frameCount);
      expect(mockConsumer2.receivedFrameCounts[0]).toBe(frameCount);
      
      // Verify samples are identical
      expect(Array.from(mockConsumer1.receivedSamples[0])).toEqual(Array.from(testSamples));
      expect(Array.from(mockConsumer2.receivedSamples[0])).toEqual(Array.from(testSamples));
    });

    it('should stop MicInput when dispatcher stops', async () => {
      const config: MicInputConfig = {
        sampleRate: 44100,
        channels: 1,
        bufferSize: 1024
      };

      await audioDispatcher.start(config);
      expect(audioDispatcher.isRunning()).toBe(true);

      await audioDispatcher.stop();
      expect(audioDispatcher.isRunning()).toBe(false);
      expect(mockMicInput.isRunning()).toBe(false);
    });
  });

  describe('Consumer Management', () => {
    it('should add and remove consumers correctly', () => {
      expect(audioDispatcher.getConsumerCount()).toBe(0);

      audioDispatcher.addConsumer(mockConsumer1);
      expect(audioDispatcher.getConsumerCount()).toBe(1);

      audioDispatcher.addConsumer(mockConsumer2);
      expect(audioDispatcher.getConsumerCount()).toBe(2);

      const removed = audioDispatcher.removeConsumer(mockConsumer1);
      expect(removed).toBe(true);
      expect(audioDispatcher.getConsumerCount()).toBe(1);

      const removedAgain = audioDispatcher.removeConsumer(mockConsumer1);
      expect(removedAgain).toBe(false);
      expect(audioDispatcher.getConsumerCount()).toBe(1);
    });

    it('should isolate consumer failures', async () => {
      audioDispatcher.addConsumer(mockConsumer1);
      audioDispatcher.addConsumer(mockConsumer2);

      // Make consumer1 throw an error
      mockConsumer1.shouldThrowError = true;

      const config: MicInputConfig = {
        sampleRate: 44100,
        channels: 1,
        bufferSize: 512
      };

      await audioDispatcher.start(config);

      const testSamples = new Float32Array([0.5, 0.6]);
      const frameCount = 2;

      // This should not throw despite consumer1 failing
      expect(() => {
        mockMicInput.simulateAudioData(testSamples, frameCount);
      }).not.toThrow();

      // Consumer1 should not have received data due to error
      expect(mockConsumer1.receivedSamples).toHaveLength(0);
      
      // Consumer2 should still receive data
      expect(mockConsumer2.receivedSamples).toHaveLength(1);
      expect(Array.from(mockConsumer2.receivedSamples[0])).toEqual(Array.from(testSamples));
    });
  });

  describe('Error Handling', () => {
    it('should handle start errors gracefully', async () => {
      // Mock MicInput to throw error on start
      const errorMicInput = new MockMicInput();
      jest.spyOn(errorMicInput, 'start').mockRejectedValue(new Error('Start failed'));
      
      const errorDispatcher = new AudioDispatcher(errorMicInput);
      
      const config: MicInputConfig = {
        sampleRate: 44100,
        channels: 1,
        bufferSize: 1024
      };

      await expect(errorDispatcher.start(config)).rejects.toThrow('Start failed');
      expect(errorDispatcher.isRunning()).toBe(false);
    });

    it('should prevent starting when already running', async () => {
      const config: MicInputConfig = {
        sampleRate: 44100,
        channels: 1,
        bufferSize: 1024
      };

      await audioDispatcher.start(config);
      
      await expect(audioDispatcher.start(config)).rejects.toThrow('AudioDispatcher is already running');
    });

    it('should handle stop gracefully when not running', async () => {
      // Should not throw when stopping a non-running dispatcher
      await expect(audioDispatcher.stop()).resolves.toBeUndefined();
    });
  });
});