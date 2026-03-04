/**
 * Unit tests for RMSProcessor - External DSP component for RMS calculation.
 * 
 * These tests verify the core functionality of RMS calculation with sliding windows,
 * subscription mechanisms, and error handling.
 */

import { RMSProcessor, RMSProcessorConfig, RMSResult } from '../../dsp-processors/RMSProcessor';

describe('RMSProcessor', () => {
  let processor: RMSProcessor;
  let config: RMSProcessorConfig;

  beforeEach(() => {
    config = {
      windowSize: 4,
      useOverlapping: false,
      overlapFactor: 0.5
    };
    processor = new RMSProcessor(config);
  });

  describe('Configuration Validation', () => {
    it('should reject invalid window size', () => {
      expect(() => {
        new RMSProcessor({ ...config, windowSize: 0 });
      }).toThrow('windowSize must be positive');

      expect(() => {
        new RMSProcessor({ ...config, windowSize: -1 });
      }).toThrow('windowSize must be positive');
    });

    it('should reject invalid overlap factor', () => {
      expect(() => {
        new RMSProcessor({ ...config, overlapFactor: -0.1 });
      }).toThrow('overlapFactor must be between 0.0 and 1.0');

      expect(() => {
        new RMSProcessor({ ...config, overlapFactor: 1.0 });
      }).toThrow('overlapFactor must be between 0.0 and 1.0');
    });

    it('should accept valid configuration', () => {
      expect(() => {
        new RMSProcessor({
          windowSize: 1024,
          useOverlapping: true,
          overlapFactor: 0.75
        });
      }).not.toThrow();
    });
  });

  describe('Subscription Management', () => {
    it('should add and remove subscribers', () => {
      const callback1 = jest.fn();
      const callback2 = jest.fn();

      expect(processor.getSubscriberCount()).toBe(0);

      processor.subscribe(callback1);
      expect(processor.getSubscriberCount()).toBe(1);

      processor.subscribe(callback2);
      expect(processor.getSubscriberCount()).toBe(2);

      const removed = processor.unsubscribe(callback1);
      expect(removed).toBe(true);
      expect(processor.getSubscriberCount()).toBe(1);

      const notRemoved = processor.unsubscribe(callback1);
      expect(notRemoved).toBe(false);
      expect(processor.getSubscriberCount()).toBe(1);
    });

    it('should handle duplicate subscriptions', () => {
      const callback = jest.fn();

      processor.subscribe(callback);
      processor.subscribe(callback); // Duplicate
      expect(processor.getSubscriberCount()).toBe(1);
    });
  });

  describe('RMS Calculation', () => {
    it('should calculate correct RMS for known signals', () => {
      const results: RMSResult[] = [];
      processor.subscribe((result) => results.push(result));

      // Test with a simple signal: [1, 0, -1, 0]
      // RMS = sqrt((1^2 + 0^2 + (-1)^2 + 0^2) / 4) = sqrt(2/4) = sqrt(0.5) ≈ 0.707
      const samples = new Float32Array([1, 0, -1, 0]);
      processor.onAudioData(samples, 4);

      expect(results).toHaveLength(1);
      expect(results[0].rms).toBeCloseTo(0.707, 3);
      expect(results[0].sampleCount).toBe(4);
    });

    it('should handle zero signal', () => {
      const results: RMSResult[] = [];
      processor.subscribe((result) => results.push(result));

      const samples = new Float32Array([0, 0, 0, 0]);
      processor.onAudioData(samples, 4);

      expect(results).toHaveLength(1);
      expect(results[0].rms).toBe(0);
    });

    it('should handle DC signal', () => {
      const results: RMSResult[] = [];
      processor.subscribe((result) => results.push(result));

      // DC signal with amplitude 0.5
      // RMS should equal the DC value
      const samples = new Float32Array([0.5, 0.5, 0.5, 0.5]);
      processor.onAudioData(samples, 4);

      expect(results).toHaveLength(1);
      expect(results[0].rms).toBeCloseTo(0.5, 3);
    });
  });

  describe('Sliding Window Behavior', () => {
    it('should update RMS as window slides (non-overlapping)', () => {
      const results: RMSResult[] = [];
      processor.subscribe((result) => results.push(result));

      // First window: [1, 1, 1, 1] -> RMS = 1.0
      processor.onAudioData(new Float32Array([1, 1, 1, 1]), 4);
      expect(results).toHaveLength(1);
      expect(results[0].rms).toBeCloseTo(1.0, 3);

      // Second window: [0, 0, 0, 0] -> RMS = 0.0
      processor.onAudioData(new Float32Array([0, 0, 0, 0]), 4);
      expect(results).toHaveLength(2);
      expect(results[1].rms).toBeCloseTo(0.0, 3);
    });

    it('should handle partial buffers correctly', () => {
      const results: RMSResult[] = [];
      processor.subscribe((result) => results.push(result));

      // Send 2 samples at a time to fill the 4-sample window
      processor.onAudioData(new Float32Array([1, 1]), 2);
      expect(results).toHaveLength(0); // Window not full yet

      processor.onAudioData(new Float32Array([1, 1]), 2);
      expect(results).toHaveLength(1); // Window now full
      expect(results[0].rms).toBeCloseTo(1.0, 3);
    });
  });

  describe('Overlapping Windows', () => {
    beforeEach(() => {
      config = {
        windowSize: 4,
        useOverlapping: true,
        overlapFactor: 0.5 // 50% overlap
      };
      processor = new RMSProcessor(config);
    });

    it('should calculate RMS with overlapping windows', () => {
      const results: RMSResult[] = [];
      processor.subscribe((result) => results.push(result));

      // With 50% overlap and window size 4, we should get updates every 2 samples
      processor.onAudioData(new Float32Array([1, 1, 1, 1]), 4);
      expect(results).toHaveLength(1); // First full window

      processor.onAudioData(new Float32Array([0, 0]), 2);
      expect(results).toHaveLength(2); // Overlapping window update
    });
  });

  describe('Error Handling', () => {
    it('should handle empty audio data gracefully', () => {
      const results: RMSResult[] = [];
      processor.subscribe((result) => results.push(result));

      processor.onAudioData(new Float32Array([]), 0);
      expect(results).toHaveLength(0);
    });

    it('should handle subscriber errors gracefully', () => {
      const goodCallback = jest.fn();
      const badCallback = jest.fn(() => {
        throw new Error('Subscriber error');
      });

      processor.subscribe(goodCallback);
      processor.subscribe(badCallback);

      // Should not throw despite bad callback
      expect(() => {
        processor.onAudioData(new Float32Array([1, 1, 1, 1]), 4);
      }).not.toThrow();

      // Good callback should still be called
      expect(goodCallback).toHaveBeenCalled();
    });
  });

  describe('Configuration Updates', () => {
    it('should update configuration without resetting state', () => {
      const results: RMSResult[] = [];
      processor.subscribe((result) => results.push(result));

      // Fill half the window
      processor.onAudioData(new Float32Array([1, 1]), 2);

      // Update overlap factor (should not reset state)
      processor.updateConfig({ overlapFactor: 0.25 });

      // Complete the window
      processor.onAudioData(new Float32Array([1, 1]), 2);
      expect(results).toHaveLength(1);
    });

    it('should reset state when window size changes', () => {
      const results: RMSResult[] = [];
      processor.subscribe((result) => results.push(result));

      // Fill half the window
      processor.onAudioData(new Float32Array([1, 1]), 2);

      // Change window size (should reset state)
      processor.updateConfig({ windowSize: 8 });

      // Previous partial data should be lost
      processor.onAudioData(new Float32Array([1, 1]), 2);
      expect(results).toHaveLength(0); // New window not full yet
    });
  });

  describe('Statistics', () => {
    it('should provide accurate statistics', () => {
      const callback = jest.fn();
      processor.subscribe(callback);

      const stats = processor.getStats();
      expect(stats.windowSize).toBe(4);
      expect(stats.bufferFull).toBe(false);
      expect(stats.currentSamples).toBe(0);
      expect(stats.subscriberCount).toBe(1);
      expect(stats.lastRMS).toBe(0);

      // Add some samples
      processor.onAudioData(new Float32Array([1, 1]), 2);
      const updatedStats = processor.getStats();
      expect(updatedStats.currentSamples).toBe(2);
      expect(updatedStats.bufferFull).toBe(false);
    });
  });

  describe('Reset Functionality', () => {
    it('should reset all internal state', () => {
      const results: RMSResult[] = [];
      processor.subscribe((result) => results.push(result));

      // Fill the window partially
      processor.onAudioData(new Float32Array([1, 1]), 2);

      processor.reset();

      const stats = processor.getStats();
      expect(stats.bufferFull).toBe(false);
      expect(stats.currentSamples).toBe(0);
      expect(stats.lastRMS).toBe(0);

      // Should start fresh after reset
      processor.onAudioData(new Float32Array([1, 1]), 2);
      expect(results).toHaveLength(0); // Window not full yet
    });
  });
});