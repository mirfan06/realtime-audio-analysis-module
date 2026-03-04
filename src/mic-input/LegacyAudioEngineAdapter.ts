/**
 * LegacyAudioEngineAdapter - Backward compatibility adapter layer.
 * 
 * This adapter wraps the new MicInput + AudioDispatcher architecture to provide
 * the same public API as the existing audio analysis system. It ensures that
 * existing code continues to work without modification while using the new
 * clean microphone input layer internally.
 * 
 * Requirements: 8.1, 8.3 - Preserve existing functionality through adaptation
 */

import { AudioDispatcher } from '../audio-routing/AudioDispatcher';
import { RMSProcessor, type RMSResult } from '../dsp-processors/RMSProcessor';
import { PeakDetector, type PeakResult } from '../dsp-processors/PeakDetector';
import type { MicInput, MicInputConfig } from '../audio-capture/types';
import type { AudioConsumer } from '../dsp-processors/types';

/**
 * Legacy analysis configuration interface that matches the existing API.
 */
export interface LegacyAnalysisConfig {
  fftSize?: number;
  sampleRate?: number;
  windowFunction?: 'hanning' | 'hamming' | 'blackman' | 'rectangular';
  smoothing?: number;
  enableTimeData?: boolean;
  bufferSize?: number;
  callbackRateHz?: number;
}

/**
 * Legacy audio analysis event data structure that matches existing API.
 */
export interface LegacyAudioAnalysisEvent {
  frequencyData: number[];
  timeData: number[];
  volume: number;
  peak: number;
  timestamp: number;
  rms?: number;
  fft?: number[];
}

/**
 * Time data capture consumer for preserving existing event emission patterns.
 * 
 * This consumer captures raw PCM data to provide time domain data in the
 * same format as the existing system.
 */
class TimeDataCapture implements AudioConsumer {
  private callback: (timeData: number[]) => void;
  private enabled: boolean = true;
  private maxSamples: number = 1024;

  constructor(callback: (timeData: number[]) => void) {
    this.callback = callback;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  setMaxSamples(maxSamples: number): void {
    this.maxSamples = maxSamples;
  }

  onAudioData(samples: Float32Array, frameCount: number): void {
    if (!this.enabled) {
      return;
    }

    // Convert Float32Array to number array and limit to maxSamples
    const sampleCount = Math.min(frameCount, this.maxSamples, samples.length);
    const timeData: number[] = new Array(sampleCount);
    
    for (let i = 0; i < sampleCount; i++) {
      timeData[i] = samples[i];
    }

    try {
      this.callback(timeData);
    } catch (error) {
      // Log error asynchronously to avoid blocking audio processing
      setTimeout(() => {
        console.error('TimeDataCapture: Callback error occurred', {
          error: error instanceof Error ? error.message : String(error),
          timestamp: new Date().toISOString()
        });
      }, 0);
    }
  }
}

/**
 * Callback type for legacy audio analysis events.
 */
export type LegacyAudioAnalysisCallback = (event: LegacyAudioAnalysisEvent) => void;

/**
 * Event emission rate limiter to match existing callback patterns.
 */
class EventRateLimiter {
  private lastEmissionTime: number = 0;
  private targetRateHz: number = 30;

  constructor(rateHz: number = 30) {
    this.targetRateHz = rateHz;
  }

  setRate(rateHz: number): void {
    this.targetRateHz = rateHz;
  }

  shouldEmit(): boolean {
    const now = performance.now();
    const minInterval = 1000 / this.targetRateHz; // Convert Hz to ms interval
    
    if (now - this.lastEmissionTime >= minInterval) {
      this.lastEmissionTime = now;
      return true;
    }
    
    return false;
  }
}

/**
 * LegacyAudioEngineAdapter provides backward compatibility with the existing
 * audio analysis API while using the new clean microphone input architecture.
 * 
 * Key responsibilities:
 * - Wrap MicInput + AudioDispatcher architecture
 * - Implement existing public API methods (startAnalysis, stopAnalysis)
 * - Wire RMSProcessor and PeakDetector to provide same data outputs
 * - Maintain existing event emission patterns and data structures
 * - Preserve existing callback signatures
 */
export class LegacyAudioEngineAdapter {
  private dispatcher: AudioDispatcher;
  private rmsProcessor: RMSProcessor;
  private peakDetector: PeakDetector;
  private timeDataCapture: TimeDataCapture;
  private rateLimiter: EventRateLimiter;
  
  // State tracking
  private isActive: boolean = false;
  private currentConfig: LegacyAnalysisConfig = {};
  
  // Event callbacks
  private eventCallbacks: Set<LegacyAudioAnalysisCallback> = new Set();
  
  // Latest values for event emission
  private latestRMS: number = 0;
  private latestPeak: number = 0;
  private latestTimeData: number[] = [];
  private latestFrequencyData: number[] = [];
  
  // Event emission control
  private pendingEventEmission: boolean = false;

  /**
   * Create a LegacyAudioEngineAdapter with the specified MicInput implementation.
   * 
   * @param micInput - Platform-specific MicInput implementation
   */
  constructor(micInput: MicInput) {
    this.dispatcher = new AudioDispatcher(micInput);
    
    // Initialize rate limiter for event emission
    this.rateLimiter = new EventRateLimiter(30); // Default 30 Hz
    
    // Initialize time data capture
    this.timeDataCapture = new TimeDataCapture((timeData: number[]) => {
      this.latestTimeData = timeData;
      this.scheduleEventEmission();
    });
    
    // Initialize DSP processors with default configurations
    this.rmsProcessor = new RMSProcessor({
      windowSize: 1024,
      useOverlapping: true,
      overlapFactor: 0.5
    });
    
    this.peakDetector = new PeakDetector({
      decayRate: 0.95,
      threshold: 0.001,
      holdTime: 100,
      updateInterval: 64
    });
    
    // Register processors with dispatcher
    this.dispatcher.addConsumer(this.timeDataCapture);
    this.dispatcher.addConsumer(this.rmsProcessor);
    this.dispatcher.addConsumer(this.peakDetector);
    
    // Subscribe to processor updates
    this.setupProcessorSubscriptions();
  }

  /**
   * Start audio analysis with the specified configuration.
   * 
   * This method maintains compatibility with the existing startAnalysis API
   * while using the new MicInput + AudioDispatcher architecture internally.
   * 
   * @param config - Legacy analysis configuration
   * @returns Promise that resolves when analysis is started
   */
  async startAnalysis(config: LegacyAnalysisConfig = {}): Promise<void> {
    if (this.isActive) {
      return; // Already running, no-op for compatibility
    }

    // Store configuration for getAnalysisConfig compatibility
    this.currentConfig = { ...config };
    
    // Convert legacy config to MicInputConfig
    const micInputConfig: MicInputConfig = {
      sampleRate: config.sampleRate || 44100,
      channels: 1, // Always mono for compatibility
      bufferSize: config.bufferSize || config.fftSize || 1024
    };
    
    // Update processor configurations based on legacy config
    this.updateProcessorConfigurations(config);
    
    // Update rate limiter based on callback rate
    if (config.callbackRateHz) {
      this.rateLimiter.setRate(config.callbackRateHz);
    }
    
    try {
      await this.dispatcher.start(micInputConfig);
      this.isActive = true;
    } catch (error) {
      this.isActive = false;
      throw error;
    }
  }

  /**
   * Stop audio analysis.
   * 
   * This method maintains compatibility with the existing stopAnalysis API.
   * 
   * @returns Promise that resolves when analysis is stopped
   */
  async stopAnalysis(): Promise<void> {
    if (!this.isActive) {
      return; // Already stopped, no-op for compatibility
    }

    try {
      await this.dispatcher.stop();
    } finally {
      this.isActive = false;
      // Reset latest values
      this.latestRMS = 0;
      this.latestPeak = 0;
      this.latestTimeData = [];
      this.latestFrequencyData = [];
    }
  }

  /**
   * Check if audio analysis is currently running.
   * 
   * @returns Promise that resolves to true if analysis is running
   */
  async isAnalyzing(): Promise<boolean> {
    return this.isActive && this.dispatcher.isRunning();
  }

  /**
   * Get the current analysis configuration.
   * 
   * @returns Promise that resolves to the current configuration
   */
  async getAnalysisConfig(): Promise<LegacyAnalysisConfig> {
    return { ...this.currentConfig };
  }

  /**
   * Set smoothing configuration.
   * 
   * This method maintains compatibility with the existing setSmoothing API.
   * Note: Smoothing is now handled by the RMSProcessor configuration.
   * 
   * @param enabled - Whether smoothing is enabled
   * @param factor - Smoothing factor (0.0 to 1.0)
   */
  async setSmoothing(enabled: boolean, factor: number): Promise<void> {
    // Update current config for getAnalysisConfig compatibility
    this.currentConfig.smoothing = enabled ? factor : 0;
    
    // Update RMSProcessor configuration
    // Note: RMSProcessor uses overlapping windows for smoothing
    this.rmsProcessor.updateConfig({
      useOverlapping: enabled,
      overlapFactor: enabled ? Math.max(0, Math.min(0.9, factor)) : 0
    });
  }

  /**
   * Set FFT configuration.
   * 
   * This method maintains compatibility with the existing setFftConfig API.
   * Note: FFT processing is not implemented in the current refactor but
   * the method is kept for API compatibility.
   * 
   * @param fftSize - FFT size
   * @param downsampleBins - Number of bins to downsample to
   */
  async setFftConfig(fftSize: number, _downsampleBins: number): Promise<void> {
    // Update current config for getAnalysisConfig compatibility
    this.currentConfig.fftSize = fftSize;
    
    // Note: FFT processing is not implemented in the current refactor
    // This method is kept for backward compatibility but has no effect
    // Future enhancement: implement FFTProcessor as AudioConsumer
  }

  /**
   * Set time data configuration.
   * 
   * This method maintains compatibility with the existing setTimeDataConfig API.
   * 
   * @param enabled - Whether time data should be included in events
   */
  async setTimeDataConfig(enabled: boolean): Promise<void> {
    // Update current config for getAnalysisConfig compatibility
    this.currentConfig.enableTimeData = enabled;
    
    // Enable/disable time data capture
    this.timeDataCapture.setEnabled(enabled);
  }

  /**
   * Add a callback to receive audio analysis events.
   * 
   * This method provides the same event-based API as the existing system.
   * 
   * @param callback - Callback to receive audio analysis events
   */
  addListener(callback: LegacyAudioAnalysisCallback): void {
    this.eventCallbacks.add(callback);
  }

  /**
   * Remove a callback from receiving audio analysis events.
   * 
   * @param callback - Callback to remove
   * @returns true if the callback was removed, false if it wasn't registered
   */
  removeListener(callback: LegacyAudioAnalysisCallback): boolean {
    return this.eventCallbacks.delete(callback);
  }

  /**
   * Remove all event callbacks.
   */
  removeAllListeners(): void {
    this.eventCallbacks.clear();
  }

  /**
   * Get the number of registered event callbacks.
   * 
   * @returns Number of registered callbacks
   */
  getListenerCount(): number {
    return this.eventCallbacks.size;
  }

  /**
   * Legacy method aliases for backward compatibility.
   */
  
  async start(config: LegacyAnalysisConfig = {}): Promise<void> {
    return this.startAnalysis(config);
  }

  async stop(): Promise<void> {
    return this.stopAnalysis();
  }

  async isRunning(): Promise<boolean> {
    return this.isAnalyzing();
  }

  /**
   * Setup subscriptions to processor updates to emit legacy events.
   */
  private setupProcessorSubscriptions(): void {
    // Subscribe to RMS updates
    this.rmsProcessor.subscribe((result: RMSResult) => {
      this.latestRMS = result.rms;
      this.scheduleEventEmission();
    });

    // Subscribe to peak updates
    this.peakDetector.subscribe((result: PeakResult) => {
      this.latestPeak = result.peak;
      this.scheduleEventEmission();
    });
  }

  /**
   * Schedule event emission with rate limiting to match existing patterns.
   */
  private scheduleEventEmission(): void {
    if (this.pendingEventEmission) {
      return; // Already scheduled
    }

    this.pendingEventEmission = true;
    
    // Use requestAnimationFrame for smooth event emission timing
    // Fallback to setTimeout if not available (Node.js environment)
    const scheduleCallback = typeof requestAnimationFrame !== 'undefined' 
      ? requestAnimationFrame 
      : (callback: () => void) => setTimeout(callback, 16); // ~60fps fallback

    scheduleCallback(() => {
      this.pendingEventEmission = false;
      
      if (this.rateLimiter.shouldEmit()) {
        this.emitAudioAnalysisEvent(performance.now());
      }
    });
  }

  /**
   * Update processor configurations based on legacy config.
   * 
   * @param config - Legacy analysis configuration
   */
  private updateProcessorConfigurations(config: LegacyAnalysisConfig): void {
    // Update RMS processor configuration
    const windowSize = config.fftSize || config.bufferSize || 1024;
    this.rmsProcessor.updateConfig({
      windowSize,
      useOverlapping: (config.smoothing || 0) > 0,
      overlapFactor: Math.max(0, Math.min(0.9, config.smoothing || 0.5))
    });

    // Update peak detector configuration
    const updateInterval = Math.max(64, Math.floor(windowSize / 16));
    this.peakDetector.updateConfig({
      updateInterval,
      decayRate: 0.95, // Default decay rate
      threshold: 0.001, // Default threshold
      holdTime: Math.floor(updateInterval / 2) // Hold for half the update interval
    });
    
    // Update time data capture configuration
    this.timeDataCapture.setMaxSamples(windowSize);
    this.timeDataCapture.setEnabled(config.enableTimeData !== false); // Default to enabled
  }

  /**
   * Emit a legacy audio analysis event to all registered callbacks.
   * 
   * This method creates the same event structure as the existing system
   * and handles callback errors gracefully.
   * 
   * @param timestamp - Event timestamp
   */
  private emitAudioAnalysisEvent(timestamp: number): void {
    if (this.eventCallbacks.size === 0) {
      return; // No listeners, skip event creation
    }

    // Create legacy event structure
    const event: LegacyAudioAnalysisEvent = {
      frequencyData: [...this.latestFrequencyData], // Copy to prevent mutation
      timeData: [...this.latestTimeData], // Copy to prevent mutation
      volume: this.latestRMS,
      peak: this.latestPeak,
      timestamp,
      rms: this.latestRMS,
      fft: [...this.latestFrequencyData] // Alias for backward compatibility
    };

    // Emit to all registered callbacks
    Array.from(this.eventCallbacks).forEach(callback => {
      try {
        callback(event);
      } catch (error) {
        // Log callback error asynchronously to avoid blocking audio processing
        setTimeout(() => {
          console.error('LegacyAudioEngineAdapter: Event callback error occurred', {
            error: error instanceof Error ? error.message : String(error),
            timestamp: new Date().toISOString()
          });
        }, 0);
      }
    });
  }

  /**
   * Get current adapter statistics for debugging and monitoring.
   * 
   * @returns Object containing current adapter state information
   */
  getStats(): {
    isRunning: boolean;
    listenerCount: number;
    consumerCount: number;
    latestRMS: number;
    latestPeak: number;
    rmsProcessorStats: any;
    peakDetectorStats: any;
  } {
    return {
      isRunning: this.isActive,
      listenerCount: this.eventCallbacks.size,
      consumerCount: this.dispatcher.getConsumerCount(),
      latestRMS: this.latestRMS,
      latestPeak: this.latestPeak,
      rmsProcessorStats: this.rmsProcessor.getStats(),
      peakDetectorStats: this.peakDetector.getStats()
    };
  }
}