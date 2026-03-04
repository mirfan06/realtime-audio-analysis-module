/**
 * Unit tests for PeakDetector - External DSP component for peak detection with decay.
 * 
 * These tests verify the core functionality of peak detection, decay behavior,
 * subscription mechanisms, and error handling.
 */

import { PeakDetector, PeakDetectorConfig, PeakResult } from '../../dsp-processors/PeakDetector';

describe('PeakDetector', () => {
  let detector: PeakDetector;
  let config: PeakDetectorConfig;

  beforeEach(() => {
    config = {
      decayRate: 0.9,
      threshold: 0.01,
      holdTime: 2,
      updateInterval: 4
    };
    detector = new PeakDetector(config);
  });

  describe('Configuration Validation', () => {
    it('should reject invalid decay rate', () => {
      expect(() => {
        new PeakDetector({ ...config, decayRate: -0.1 });
      }).toThrow('decayRate must be between 0.0 and 1.0');

      expect(() => {
        new PeakDetector({ ...config, decayRate: 1.1 });
      }).toThrow('decayRate must be between 0.0 and 1.0');
    });

    it('should reject invalid threshold', () => {
      expect(() => {
        new PeakDetector({ ...config, threshold: -0.1 });
      }).toThrow('threshold must be non-negative');
    });

    it('should reject invalid hold time', () => {
      expect(() => {
        new PeakDetector({ ...config, holdTime: -1 });
      }).toThrow('holdTime must be non-negative');
    });

    it('should reject invalid update interval', () => {
      expect(() => {
        new PeakDetector({ ...config, updateInterval: 0 });
      }).toThrow('updateInterval must be positive');

      expect(() => {
        new PeakDetector({ ...config, updateInterval: -1 });
      }).toThrow('updateInterval must be positive');
    });

    it('should accept valid configuration', () => {
      expect(() => {
        new PeakDetector({
          decayRate: 0.95,
          threshold: 0.05,
          holdTime: 10,
          updateInterval: 8
        });
      }).not.toThrow();
    });
  });

  describe('Subscription Management', () => {
    it('should add and remove subscribers', () => {
      const callback1 = jest.fn();
      const callback2 = jest.fn();

      expect(detector.getSubscriberCount()).toBe(0);

      detector.subscribe(callback1);
      expect(detector.getSubscriberCount()).toBe(1);

      detector.subscribe(callback2);
      expect(detector.getSubscriberCount()).toBe(2);

      const removed = detector.unsubscribe(callback1);
      expect(removed).toBe(true);
      expect(detector.getSubscriberCount()).toBe(1);

      const notRemoved = detector.unsubscribe(callback1);
      expect(notRemoved).toBe(false);
      expect(detector.getSubscriberCount()).toBe(1);
    });

    it('should handle duplicate subscriptions', () => {
      const callback = jest.fn();

      detector.subscribe(callback);
      detector.subscribe(callback); // Duplicate
      expect(detector.getSubscriberCount()).toBe(1);
    });
  });

  describe('Peak Detection', () => {
    it('should detect new peaks above threshold', () => {
      const results: PeakResult[] = [];
      detector.subscribe((result) => results.push(result));

      // Send samples with a clear peak
      const samples = new Float32Array([0.1, 0.5, 0.2, 0.1]);
      detector.onAudioData(samples, 4);

      expect(results).toHaveLength(1);
      expect(results[0].peak).toBeCloseTo(0.5, 3);
      expect(results[0].isNewPeak).toBe(true);
    });

    it('should ignore peaks below threshold', () => {
      const results: PeakResult[] = [];
      detector.subscribe((result) => results.push(result));

      // Send samples all below threshold (0.01)
      const samples = new Float32Array([0.005, 0.008, 0.003, 0.007]);
      detector.onAudioData(samples, 4);

      expect(results).toHaveLength(1);
      expect(results[0].peak).toBe(0); // Should remain at 0
      expect(results[0].isNewPeak).toBe(false);
    });

    it('should track absolute values (handle negative peaks)', () => {
      const results: PeakResult[] = [];
      detector.subscribe((result) => results.push(result));

      // Send samples with negative peak
      const samples = new Float32Array([0.1, -0.6, 0.2, 0.1]);
      detector.onAudioData(samples, 4);

      expect(results).toHaveLength(1);
      expect(results[0].peak).toBeCloseTo(0.6, 3);
      expect(results[0].isNewPeak).toBe(true);
    });
  });

  describe('Decay Behavior', () => {
    beforeEach(() => {
      config = {
        decayRate: 0.5, // Fast decay for testing
        threshold: 0.01,
        holdTime: 0, // No hold time for immediate decay
        updateInterval: 1 // Update every sample
      };
      detector = new PeakDetector(config);
    });

    it('should apply decay when no new peaks are detected', () => {
      const results: PeakResult[] = [];
      detector.subscribe((result) => results.push(result));

      // First, establish a peak
      detector.onAudioData(new Float32Array([0.8]), 1);
      expect(results[0].peak).toBeCloseTo(0.8, 3);

      // Then send lower samples to trigger decay
      detector.onAudioData(new Float32Array([0.1]), 1);
      expect(results[1].peak).toBeCloseTo(0.4, 3); // 0.8 * 0.5 = 0.4

      detector.onAudioData(new Float32Array([0.1]), 1);
      expect(results[2].peak).toBeCloseTo(0.2, 3); // 0.4 * 0.5 = 0.2
    });

    it('should reset peak to zero when decayed below threshold', () => {
      const results: PeakResult[] = [];
      detector.subscribe((result) => results.push(result));

      // Start with a small peak just above threshold
      detector.onAudioData(new Float32Array([0.02]), 1);
      expect(results[0].peak).toBeCloseTo(0.02, 3);

      // Decay should bring it below threshold and reset to 0
      detector.onAudioData(new Float32Array([0.005]), 1);
      expect(results[1].peak).toBe(0);
    });
  });

  describe('Hold Time Behavior', () => {
    beforeEach(() => {
      config = {
        decayRate: 0.5,
        threshold: 0.01,
        holdTime: 3, // Hold for 3 samples
        updateInterval: 1
      };
      detector = new PeakDetector(config);
    });

    it('should hold peak value during hold time', () => {
      const results: PeakResult[] = [];
      detector.subscribe((result) => results.push(result));

      // Establish a peak
      detector.onAudioData(new Float32Array([0.8]), 1);
      expect(results[0].peak).toBeCloseTo(0.8, 3);

      // During hold time, peak should not decay
      detector.onAudioData(new Float32Array([0.1]), 1);
      expect(results[1].peak).toBeCloseTo(0.8, 3); // No decay yet

      detector.onAudioData(new Float32Array([0.1]), 1);
      expect(results[2].peak).toBeCloseTo(0.8, 3); // Still no decay

      detector.onAudioData(new Float32Array([0.1]), 1);
      expect(results[3].peak).toBeCloseTo(0.8, 3); // Hold time complete

      // After hold time, decay should begin
      detector.onAudioData(new Float32Array([0.1]), 1);
      expect(results[4].peak).toBeCloseTo(0.4, 3); // Now decaying
    });
  });

  describe('Update Interval', () => {
    beforeEach(() => {
      config = {
        decayRate: 0.9,
        threshold: 0.01,
        holdTime: 0,
        updateInterval: 3 // Update every 3 samples
      };
      detector = new PeakDetector(config);
    });

    it('should only notify subscribers at update intervals', () => {
      const results: PeakResult[] = [];
      detector.subscribe((result) => results.push(result));

      // Send same value multiple times (no new peaks after first)
      detector.onAudioData(new Float32Array([0.2]), 1);
      expect(results).toHaveLength(1); // First peak triggers immediate notification
      results.length = 0; // Clear results

      detector.onAudioData(new Float32Array([0.1]), 1); // Lower value, no new peak
      expect(results).toHaveLength(0); // No update yet

      detector.onAudioData(new Float32Array([0.1]), 1); // Same value, no new peak
      expect(results).toHaveLength(0); // Still no update

      detector.onAudioData(new Float32Array([0.1]), 1); // Same value, now interval reached
      expect(results).toHaveLength(1); // Now we get an update
      expect(results[0].isNewPeak).toBe(false); // Not a new peak
    });

    it('should notify immediately on new peaks regardless of interval', () => {
      const results: PeakResult[] = [];
      detector.subscribe((result) => results.push(result));

      // Send a new peak on first sample
      detector.onAudioData(new Float32Array([0.5]), 1);
      expect(results).toHaveLength(1); // Immediate notification for new peak
      expect(results[0].isNewPeak).toBe(true);
    });
  });

  describe('Error Handling', () => {
    it('should handle empty audio data gracefully', () => {
      const results: PeakResult[] = [];
      detector.subscribe((result) => results.push(result));

      detector.onAudioData(new Float32Array([]), 0);
      expect(results).toHaveLength(0);
    });

    it('should handle subscriber errors gracefully', () => {
      const goodCallback = jest.fn();
      const badCallback = jest.fn(() => {
        throw new Error('Subscriber error');
      });

      detector.subscribe(goodCallback);
      detector.subscribe(badCallback);

      // Should not throw despite bad callback
      expect(() => {
        detector.onAudioData(new Float32Array([0.5, 0.3, 0.1, 0.2]), 4);
      }).not.toThrow();

      // Good callback should still be called
      expect(goodCallback).toHaveBeenCalled();
    });
  });

  describe('Configuration Updates', () => {
    it('should update configuration without affecting current state', () => {
      const results: PeakResult[] = [];
      detector.subscribe((result) => results.push(result));

      // Establish a peak
      detector.onAudioData(new Float32Array([0.5, 0.1, 0.1, 0.1]), 4);
      const initialPeak = results[0].peak;

      // Update decay rate
      detector.updateConfig({ decayRate: 0.8 });

      // Current peak should be unchanged
      expect(detector.getCurrentPeak()).toBeCloseTo(initialPeak, 3);
    });

    it('should validate updated configuration', () => {
      expect(() => {
        detector.updateConfig({ decayRate: 1.5 });
      }).toThrow('decayRate must be between 0.0 and 1.0');
    });
  });

  describe('Statistics', () => {
    it('should provide accurate statistics', () => {
      const callback = jest.fn();
      detector.subscribe(callback);

      const stats = detector.getStats();
      expect(stats.currentPeak).toBe(0);
      expect(stats.decayRate).toBe(0.9);
      expect(stats.threshold).toBe(0.01);
      expect(stats.subscriberCount).toBe(1);
      expect(stats.totalSamplesProcessed).toBe(0);

      // Process some samples
      detector.onAudioData(new Float32Array([0.5, 0.3]), 2);
      const updatedStats = detector.getStats();
      expect(updatedStats.currentPeak).toBeCloseTo(0.5, 3);
      expect(updatedStats.totalSamplesProcessed).toBe(2);
    });
  });

  describe('Reset Functionality', () => {
    it('should reset all internal state', () => {
      const results: PeakResult[] = [];
      detector.subscribe((result) => results.push(result));

      // Establish a peak
      detector.onAudioData(new Float32Array([0.8, 0.1, 0.1, 0.1]), 4);
      expect(detector.getCurrentPeak()).toBeCloseTo(0.8, 3);

      detector.reset();

      expect(detector.getCurrentPeak()).toBe(0);
      const stats = detector.getStats();
      expect(stats.totalSamplesProcessed).toBe(0);
    });
  });

  describe('Utility Methods', () => {
    it('should force update notifications', () => {
      const results: PeakResult[] = [];
      detector.subscribe((result) => results.push(result));

      // Establish a peak but don't reach update interval
      detector.onAudioData(new Float32Array([0.5]), 1);
      expect(results).toHaveLength(1); // New peak notification

      // Force an update
      detector.forceUpdate();
      expect(results).toHaveLength(2); // Forced update
      expect(results[1].isNewPeak).toBe(false);
    });

    it('should simulate peaks for testing', () => {
      const results: PeakResult[] = [];
      detector.subscribe((result) => results.push(result));

      detector.simulatePeak(0.7);
      expect(results).toHaveLength(1);
      expect(results[0].peak).toBeCloseTo(0.7, 3);
      expect(results[0].isNewPeak).toBe(true);

      // Should ignore peaks below threshold
      detector.simulatePeak(0.005);
      expect(results).toHaveLength(1); // No new notification
    });
  });
});