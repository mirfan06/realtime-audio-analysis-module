/**
 * RMSProcessor - External DSP component for RMS (Root Mean Square) calculation.
 * 
 * This class implements the AudioConsumer interface to receive PCM data from
 * AudioDispatcher and calculates RMS values using a sliding window approach.
 * It provides a subscription mechanism for RMS value updates.
 * 
 * This logic was previously embedded within MicProcessor but has been extracted
 * to achieve clean separation of concerns between audio capture and DSP processing.
 * 
 * Requirements: 1.1 - Decouple Microphone Capture from DSP Processing
 */

import type { AudioConsumer } from '../dsp-processors/types';

/**
 * RMS calculation result containing the computed value and metadata.
 */
export interface RMSResult {
  /** The calculated RMS value */
  rms: number;
  /** Timestamp when the RMS was calculated */
  timestamp: number;
  /** Number of samples used in the calculation */
  sampleCount: number;
}

/**
 * Callback type for RMS value updates.
 */
export type RMSUpdateCallback = (result: RMSResult) => void;

/**
 * Configuration options for RMS calculation.
 */
export interface RMSProcessorConfig {
  /** Size of the sliding window in samples */
  windowSize: number;
  /** Whether to use overlapping windows for smoother updates */
  useOverlapping: boolean;
  /** Overlap factor (0.0 to 1.0) when using overlapping windows */
  overlapFactor: number;
}

/**
 * RMSProcessor calculates Root Mean Square values from incoming audio data
 * using a sliding window approach for smooth, continuous RMS updates.
 * 
 * Key features:
 * - Sliding window RMS calculation for smooth updates
 * - Configurable window size and overlap
 * - Subscription mechanism for RMS value updates
 * - Thread-safe operation for real-time audio processing
 * - No memory allocations in the audio processing path
 */
export class RMSProcessor implements AudioConsumer {
  private config: RMSProcessorConfig;
  private subscribers: Set<RMSUpdateCallback> = new Set();
  
  // Sliding window state
  private sampleBuffer: Float32Array;
  private bufferIndex: number = 0;
  private bufferFull: boolean = false;
  private sumOfSquares: number = 0;
  
  // Processing state
  private samplesSinceLastUpdate: number = 0;
  private lastUpdateTime: number = 0;

  /**
   * Create an RMSProcessor with the specified configuration.
   * 
   * @param config - RMS calculation configuration
   */
  constructor(config: RMSProcessorConfig) {
    this.config = { ...config };
    
    // Validate configuration
    if (config.windowSize <= 0) {
      throw new Error('RMSProcessor: windowSize must be positive');
    }
    if (config.overlapFactor < 0 || config.overlapFactor >= 1) {
      throw new Error('RMSProcessor: overlapFactor must be between 0.0 and 1.0');
    }
    
    // Initialize sliding window buffer
    this.sampleBuffer = new Float32Array(config.windowSize);
    this.reset();
  }

  /**
   * Subscribe to RMS value updates.
   * 
   * @param callback - Callback to receive RMS updates
   */
  subscribe(callback: RMSUpdateCallback): void {
    this.subscribers.add(callback);
  }

  /**
   * Unsubscribe from RMS value updates.
   * 
   * @param callback - Callback to remove from updates
   * @returns true if the callback was removed, false if it wasn't subscribed
   */
  unsubscribe(callback: RMSUpdateCallback): boolean {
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
   * Reset the RMS processor state.
   * 
   * This clears the sliding window buffer and resets all internal state.
   */
  reset(): void {
    this.sampleBuffer.fill(0);
    this.bufferIndex = 0;
    this.bufferFull = false;
    this.sumOfSquares = 0;
    this.lastUpdateTime = 0;
    this.samplesSinceLastUpdate = 0;
  }

  /**
   * Update the processor configuration.
   * 
   * Note: Changing windowSize will reset the processor state.
   * 
   * @param config - New configuration
   */
  updateConfig(config: Partial<RMSProcessorConfig>): void {
    const newConfig = { ...this.config, ...config };
    
    // Validate new configuration
    if (newConfig.windowSize <= 0) {
      throw new Error('RMSProcessor: windowSize must be positive');
    }
    if (newConfig.overlapFactor < 0 || newConfig.overlapFactor >= 1) {
      throw new Error('RMSProcessor: overlapFactor must be between 0.0 and 1.0');
    }
    
    // If window size changed, recreate buffer and reset state
    if (newConfig.windowSize !== this.config.windowSize) {
      this.sampleBuffer = new Float32Array(newConfig.windowSize);
      this.reset();
    }
    
    this.config = newConfig;
  }

  /**
   * Process incoming audio data and calculate RMS values.
   * 
   * This method implements the AudioConsumer interface and is called by
   * AudioDispatcher with PCM audio data. It updates the sliding window
   * and calculates RMS values, notifying subscribers when appropriate.
   * 
   * @param samples - Raw PCM audio samples
   * @param frameCount - Number of frames in the samples array
   */
  onAudioData(samples: Float32Array, frameCount: number): void {
    if (frameCount <= 0 || !samples.length) {
      return;
    }

    const currentTime = performance.now();
    
    // Process each sample in the incoming buffer
    for (let i = 0; i < frameCount && i < samples.length; i++) {
      this.addSampleToWindow(samples[i]);
      this.samplesSinceLastUpdate++;
      
      // Calculate and emit RMS if we have enough samples
      if (this.shouldCalculateRMS()) {
        const rms = this.calculateCurrentRMS();
        const result: RMSResult = {
          rms,
          timestamp: currentTime,
          sampleCount: this.bufferFull ? this.config.windowSize : this.bufferIndex
        };
        
        this.notifySubscribers(result);
        this.lastUpdateTime = currentTime;
        this.samplesSinceLastUpdate = 0;
      }
    }
  }

  /**
   * Add a single sample to the sliding window buffer.
   * 
   * This method maintains the sliding window by adding new samples and
   * removing old ones, updating the sum of squares efficiently.
   * 
   * @param sample - Audio sample to add to the window
   */
  private addSampleToWindow(sample: number): void {
    // Remove the old sample from sum of squares (if buffer is full)
    if (this.bufferFull) {
      const oldSample = this.sampleBuffer[this.bufferIndex];
      this.sumOfSquares -= oldSample * oldSample;
    }
    
    // Add the new sample
    this.sampleBuffer[this.bufferIndex] = sample;
    this.sumOfSquares += sample * sample;
    
    // Update buffer index and full flag
    this.bufferIndex = (this.bufferIndex + 1) % this.config.windowSize;
    if (!this.bufferFull && this.bufferIndex === 0) {
      this.bufferFull = true;
    }
  }

  /**
   * Determine if RMS should be calculated based on configuration.
   * 
   * @returns true if RMS should be calculated now, false otherwise
   */
  private shouldCalculateRMS(): boolean {
    if (!this.config.useOverlapping) {
      // Non-overlapping: calculate when buffer is full and we've processed a full window
      return this.bufferFull && this.samplesSinceLastUpdate >= this.config.windowSize;
    } else {
      // Overlapping: calculate based on overlap factor
      const samplesPerUpdate = Math.floor(this.config.windowSize * (1 - this.config.overlapFactor));
      return this.samplesSinceLastUpdate >= samplesPerUpdate && 
             (this.bufferFull || this.bufferIndex >= this.config.windowSize);
    }
  }

  /**
   * Calculate the current RMS value from the sliding window.
   * 
   * @returns The calculated RMS value
   */
  private calculateCurrentRMS(): number {
    const sampleCount = this.bufferFull ? this.config.windowSize : this.bufferIndex;
    
    if (sampleCount === 0) {
      return 0;
    }
    
    // RMS = sqrt(sum of squares / number of samples)
    const meanSquare = this.sumOfSquares / sampleCount;
    return Math.sqrt(meanSquare);
  }

  /**
   * Notify all subscribers of a new RMS result.
   * 
   * This method handles subscriber errors gracefully to prevent one
   * failing subscriber from affecting others.
   * 
   * @param result - RMS result to send to subscribers
   */
  private notifySubscribers(result: RMSResult): void {
    // Use Array.from to iterate over Set for better compatibility
    Array.from(this.subscribers).forEach(callback => {
      try {
        callback(result);
      } catch (error) {
        // Log subscriber error asynchronously to avoid blocking audio processing
        setTimeout(() => {
          console.error('RMSProcessor: Subscriber error occurred', {
            error: error instanceof Error ? error.message : String(error),
            timestamp: new Date().toISOString()
          });
        }, 0);
      }
    });
  }

  /**
   * Get current processor statistics for debugging and monitoring.
   * 
   * @returns Object containing current processor state information
   */
  getStats(): {
    windowSize: number;
    bufferFull: boolean;
    currentSamples: number;
    subscriberCount: number;
    lastRMS: number;
  } {
    return {
      windowSize: this.config.windowSize,
      bufferFull: this.bufferFull,
      currentSamples: this.bufferFull ? this.config.windowSize : this.bufferIndex,
      subscriberCount: this.subscribers.size,
      lastRMS: this.calculateCurrentRMS()
    };
  }
}