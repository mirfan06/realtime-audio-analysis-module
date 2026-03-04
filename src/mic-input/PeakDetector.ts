/**
 * PeakDetector - External DSP component for peak detection with decay.
 * 
 * This class implements the AudioConsumer interface to receive PCM data from
 * AudioDispatcher and detects peak audio levels with configurable decay rates.
 * It provides a subscription mechanism for peak value updates.
 * 
 * This logic was previously embedded within MicProcessor but has been extracted
 * to achieve clean separation of concerns between audio capture and DSP processing.
 * 
 * Requirements: 1.2 - Decouple Microphone Capture from DSP Processing
 */

import type { AudioConsumer } from '../dsp-processors/types';

/**
 * Peak detection result containing the detected peak and metadata.
 */
export interface PeakResult {
  /** The current peak value (absolute) */
  peak: number;
  /** Whether this is a new peak (not decayed) */
  isNewPeak: boolean;
  /** Timestamp when the peak was detected/updated */
  timestamp: number;
  /** Number of samples processed since last peak update */
  sampleCount: number;
}

/**
 * Callback type for peak value updates.
 */
export type PeakUpdateCallback = (result: PeakResult) => void;

/**
 * Configuration options for peak detection.
 */
export interface PeakDetectorConfig {
  /** Decay rate per sample (0.0 to 1.0, where 1.0 = no decay) */
  decayRate: number;
  /** Minimum peak threshold (peaks below this are ignored) */
  threshold: number;
  /** Hold time in samples before decay starts */
  holdTime: number;
  /** Update interval in samples (how often to notify subscribers) */
  updateInterval: number;
}

/**
 * PeakDetector identifies and tracks peak audio levels with configurable decay.
 * 
 * Key features:
 * - Real-time peak detection with configurable decay rates
 * - Hold time before decay begins (useful for visual meters)
 * - Configurable threshold to ignore noise floor
 * - Subscription mechanism for peak value updates
 * - Thread-safe operation for real-time audio processing
 * - No memory allocations in the audio processing path
 */
export class PeakDetector implements AudioConsumer {
  private config: PeakDetectorConfig;
  private subscribers: Set<PeakUpdateCallback> = new Set();
  
  // Peak detection state
  private currentPeak: number = 0;
  private lastNewPeakTime: number = 0;
  private holdSamplesRemaining: number = 0;
  
  // Processing state
  private samplesSinceLastUpdate: number = 0;
  private totalSamplesProcessed: number = 0;

  /**
   * Create a PeakDetector with the specified configuration.
   * 
   * @param config - Peak detection configuration
   */
  constructor(config: PeakDetectorConfig) {
    this.config = { ...config };
    
    // Validate configuration
    if (config.decayRate < 0 || config.decayRate > 1) {
      throw new Error('PeakDetector: decayRate must be between 0.0 and 1.0');
    }
    if (config.threshold < 0) {
      throw new Error('PeakDetector: threshold must be non-negative');
    }
    if (config.holdTime < 0) {
      throw new Error('PeakDetector: holdTime must be non-negative');
    }
    if (config.updateInterval <= 0) {
      throw new Error('PeakDetector: updateInterval must be positive');
    }
    
    this.reset();
  }

  /**
   * Subscribe to peak value updates.
   * 
   * @param callback - Callback to receive peak updates
   */
  subscribe(callback: PeakUpdateCallback): void {
    this.subscribers.add(callback);
  }

  /**
   * Unsubscribe from peak value updates.
   * 
   * @param callback - Callback to remove from updates
   * @returns true if the callback was removed, false if it wasn't subscribed
   */
  unsubscribe(callback: PeakUpdateCallback): boolean {
    return this.subscribers.delete(callback);
  }

  /**
   * Get the number of current subscribers.
   * 
   * @returns Number of subscribed callbacks
   */
  getSubscriberCount(): number {
    return this.subscribers.size;
  }

  /**
   * Reset the peak detector state.
   * 
   * This clears the current peak and resets all internal state.
   */
  reset(): void {
    this.currentPeak = 0;
    this.lastNewPeakTime = 0;
    this.holdSamplesRemaining = 0;
    this.samplesSinceLastUpdate = 0;
    this.totalSamplesProcessed = 0;
  }

  /**
   * Update the detector configuration.
   * 
   * @param config - New configuration (partial update supported)
   */
  updateConfig(config: Partial<PeakDetectorConfig>): void {
    const newConfig = { ...this.config, ...config };
    
    // Validate new configuration
    if (newConfig.decayRate < 0 || newConfig.decayRate > 1) {
      throw new Error('PeakDetector: decayRate must be between 0.0 and 1.0');
    }
    if (newConfig.threshold < 0) {
      throw new Error('PeakDetector: threshold must be non-negative');
    }
    if (newConfig.holdTime < 0) {
      throw new Error('PeakDetector: holdTime must be non-negative');
    }
    if (newConfig.updateInterval <= 0) {
      throw new Error('PeakDetector: updateInterval must be positive');
    }
    
    this.config = newConfig;
  }

  /**
   * Get the current peak value without waiting for the next update.
   * 
   * @returns Current peak value
   */
  getCurrentPeak(): number {
    return this.currentPeak;
  }

  /**
   * Process incoming audio data and detect peak values.
   * 
   * This method implements the AudioConsumer interface and is called by
   * AudioDispatcher with PCM audio data. It analyzes the audio for peaks,
   * applies decay, and notifies subscribers when appropriate.
   * 
   * @param samples - Raw PCM audio samples
   * @param frameCount - Number of frames in the samples array
   */
  onAudioData(samples: Float32Array, frameCount: number): void {
    if (frameCount <= 0 || !samples.length) {
      return;
    }

    const currentTime = performance.now();
    let newPeakDetected = false;
    let maxPeakInBuffer = this.currentPeak;
    
    // Process each sample in the incoming buffer
    for (let i = 0; i < frameCount && i < samples.length; i++) {
      const absSample = Math.abs(samples[i]);
      
      // Check if this sample is a new peak
      if (absSample > maxPeakInBuffer && absSample >= this.config.threshold) {
        maxPeakInBuffer = absSample;
        newPeakDetected = true;
      }
      
      this.samplesSinceLastUpdate++;
      this.totalSamplesProcessed++;
    }
    
    // Update current peak if we found a new one
    if (newPeakDetected) {
      this.currentPeak = maxPeakInBuffer;
      this.lastNewPeakTime = currentTime;
      this.holdSamplesRemaining = this.config.holdTime;
    } else {
      // Apply decay if hold time has expired
      if (this.holdSamplesRemaining > 0) {
        this.holdSamplesRemaining -= frameCount;
        if (this.holdSamplesRemaining < 0) {
          this.holdSamplesRemaining = 0;
        }
      } else {
        // Apply exponential decay
        for (let i = 0; i < frameCount; i++) {
          this.currentPeak *= this.config.decayRate;
        }
        
        // Clamp to threshold to avoid infinite decay
        if (this.currentPeak < this.config.threshold) {
          this.currentPeak = 0;
        }
      }
    }
    
    // Notify subscribers if update interval reached OR new peak detected
    if (this.shouldNotifySubscribers() || newPeakDetected) {
      const result: PeakResult = {
        peak: this.currentPeak,
        isNewPeak: newPeakDetected,
        timestamp: currentTime,
        sampleCount: this.samplesSinceLastUpdate
      };
      
      this.notifySubscribers(result);
      this.samplesSinceLastUpdate = 0;
    }
  }

  /**
   * Determine if subscribers should be notified based on update interval.
   * 
   * @returns true if subscribers should be notified, false otherwise
   */
  private shouldNotifySubscribers(): boolean {
    return this.samplesSinceLastUpdate >= this.config.updateInterval;
  }

  /**
   * Notify all subscribers of a new peak result.
   * 
   * This method handles subscriber errors gracefully to prevent one
   * failing subscriber from affecting others.
   * 
   * @param result - Peak result to send to subscribers
   */
  private notifySubscribers(result: PeakResult): void {
    // Use Array.from to iterate over Set for better compatibility
    Array.from(this.subscribers).forEach(callback => {
      try {
        callback(result);
      } catch (error) {
        // Log subscriber error asynchronously to avoid blocking audio processing
        setTimeout(() => {
          console.error('PeakDetector: Subscriber error occurred', {
            error: error instanceof Error ? error.message : String(error),
            timestamp: new Date().toISOString()
          });
        }, 0);
      }
    });
  }

  /**
   * Get current detector statistics for debugging and monitoring.
   * 
   * @returns Object containing current detector state information
   */
  getStats(): {
    currentPeak: number;
    decayRate: number;
    threshold: number;
    holdSamplesRemaining: number;
    totalSamplesProcessed: number;
    subscriberCount: number;
    timeSinceLastPeak: number;
  } {
    return {
      currentPeak: this.currentPeak,
      decayRate: this.config.decayRate,
      threshold: this.config.threshold,
      holdSamplesRemaining: this.holdSamplesRemaining,
      totalSamplesProcessed: this.totalSamplesProcessed,
      subscriberCount: this.subscribers.size,
      timeSinceLastPeak: performance.now() - this.lastNewPeakTime
    };
  }

  /**
   * Force a peak update notification to all subscribers.
   * 
   * This can be useful for testing or when you need to ensure subscribers
   * receive the current peak value immediately.
   */
  forceUpdate(): void {
    const result: PeakResult = {
      peak: this.currentPeak,
      isNewPeak: false,
      timestamp: performance.now(),
      sampleCount: this.samplesSinceLastUpdate
    };
    
    this.notifySubscribers(result);
    this.samplesSinceLastUpdate = 0;
  }

  /**
   * Simulate a peak for testing purposes.
   * 
   * This method is useful for testing subscriber behavior and peak detection
   * logic without requiring actual audio input.
   * 
   * @param peakValue - Peak value to simulate
   */
  simulatePeak(peakValue: number): void {
    if (peakValue >= this.config.threshold) {
      this.currentPeak = peakValue;
      this.lastNewPeakTime = performance.now();
      this.holdSamplesRemaining = this.config.holdTime;
      
      const result: PeakResult = {
        peak: this.currentPeak,
        isNewPeak: true,
        timestamp: this.lastNewPeakTime,
        sampleCount: 0
      };
      
      this.notifySubscribers(result);
    }
  }
}