/**
 * Cross-platform MicInput interface and types for the microphone input layer refactor.
 * 
 * This module defines the clean abstraction for microphone capture that separates
 * audio capture from DSP processing, routing, and orchestration logic.
 * 
 * Requirements: 6.1, 6.2, 6.3, 6.4, 6.5
 */

// Re-export lock-free utilities
export { LockFreeRingBuffer, AudioRingBuffer, AudioFrame } from './LockFreeRingBuffer';
export { AtomicCallback, AtomicPCMCallback, LockFreeEventEmitter, PCMCallbackFunction } from './AtomicCallback';

/**
 * Configuration interface for microphone input capture.
 * 
 * Defines the audio parameters needed to configure the microphone input
 * without any DSP processing configuration.
 */
export interface MicInputConfig {
  /** Sample rate in Hz (e.g., 44100, 48000) */
  sampleRate: number;
  
  /** Number of audio channels (1 for mono, 2 for stereo) */
  channels: number;
  
  /** Buffer size in frames (power of 2, typically 256-2048) */
  bufferSize: number;
}

/**
 * Callback type signature for receiving raw PCM audio data.
 * 
 * This callback is invoked from the real-time audio thread and must not:
 * - Perform dynamic memory allocations
 * - Use logging operations
 * - Acquire locks or perform blocking operations
 * - Throw exceptions
 * 
 * @param samples - Raw PCM audio samples as Float32Array
 * @param frameCount - Number of frames in the samples array
 */
export type PCMCallback = (samples: Float32Array, frameCount: number) => void;

/**
 * Core interface for cross-platform microphone input capture.
 * 
 * This interface provides a clean abstraction for microphone capture that:
 * - Only handles raw PCM audio capture
 * - Does not contain any DSP processing logic
 * - Does not contain routing or orchestration logic
 * - Maintains real-time thread safety
 * 
 * Platform-specific implementations:
 * - Android: Uses AudioRecord
 * - iOS: Uses AVAudioEngine with installTap
 */
export interface MicInput {
  /**
   * Start microphone capture with the specified configuration and callback.
   * 
   * @param config - Audio capture configuration
   * @param onPCM - Callback to receive raw PCM audio data
   * @returns Promise that resolves when capture is successfully started
   * @throws Error if configuration is invalid or capture cannot be started
   */
  start(config: MicInputConfig, onPCM: PCMCallback): Promise<void>;

  /**
   * Stop microphone capture.
   * 
   * @returns Promise that resolves when capture is successfully stopped
   */
  stop(): Promise<void>;

  /**
   * Query the current capture state.
   * 
   * @returns true if microphone capture is currently active, false otherwise
   */
  isRunning(): boolean;

  /**
   * Update the PCM callback while capture is running.
   * 
   * This method allows changing the callback function without stopping and
   * restarting the capture. The update is performed in a thread-safe manner.
   * 
   * @param onPCM - New callback to receive raw PCM audio data
   */
  updateCallback(onPCM: PCMCallback): void;
}

/**
 * Audio format information for platform-specific implementations.
 * 
 * This interface provides metadata about the audio format being captured,
 * useful for platform-specific optimizations and validation.
 */
export interface AudioFormat {
  /** Sample rate in Hz */
  sampleRate: number;
  
  /** Number of audio channels */
  channels: number;
  
  /** Bits per sample (always 32 for Float32) */
  bitsPerSample: number;
  
  /** Whether samples are floating point (always true for our PCM format) */
  isFloat: boolean;
}

/**
 * Configuration validator interface for validating MicInput configurations.
 * 
 * Platform-specific implementations should validate configurations against
 * hardware capabilities and supported formats.
 */
export interface MicInputConfigValidator {
  /**
   * Validate sample rate against supported values.
   * 
   * @param rate - Sample rate to validate
   * @returns true if sample rate is supported, false otherwise
   */
  validateSampleRate(rate: number): boolean;

  /**
   * Validate channel count against supported values.
   * 
   * @param channels - Number of channels to validate
   * @returns true if channel count is supported, false otherwise
   */
  validateChannels(channels: number): boolean;

  /**
   * Validate buffer size against supported values.
   * 
   * @param size - Buffer size to validate
   * @returns true if buffer size is supported, false otherwise
   */
  validateBufferSize(size: number): boolean;
}

/**
 * Error types that can occur during microphone input operations.
 */
export enum MicInputError {
  /** Configuration parameters are invalid */
  INVALID_CONFIG = 'INVALID_CONFIG',
  
  /** Microphone permission not granted */
  PERMISSION_DENIED = 'PERMISSION_DENIED',
  
  /** Audio hardware not available */
  HARDWARE_UNAVAILABLE = 'HARDWARE_UNAVAILABLE',
  
  /** Audio format not supported by hardware */
  FORMAT_NOT_SUPPORTED = 'FORMAT_NOT_SUPPORTED',
  
  /** Capture is already running */
  ALREADY_RUNNING = 'ALREADY_RUNNING',
  
  /** Capture is not running */
  NOT_RUNNING = 'NOT_RUNNING',
  
  /** Platform-specific error occurred */
  PLATFORM_ERROR = 'PLATFORM_ERROR'
}

/**
 * Exception class for MicInput-related errors.
 */
export class MicInputException extends Error {
  constructor(
    public readonly errorType: MicInputError,
    message: string,
    public readonly cause?: Error
  ) {
    super(message);
    this.name = 'MicInputException';
  }
}

/**
 * Interface for audio data consumers that receive PCM data from AudioDispatcher.
 * 
 * Audio consumers process audio data for specific purposes like RMS calculation,
 * peak detection, FFT analysis, or recording. They are registered with the
 * AudioDispatcher to receive audio data.
 * 
 * Zero-copy contract: Consumers receive a read-only reference to the audio buffer
 * to avoid copying. Consumers MUST NOT modify the buffer contents as the same
 * buffer reference is shared among all consumers.
 */
export interface AudioConsumer {
  /**
   * Process incoming audio data.
   * 
   * This method is called from the audio processing thread (not real-time thread)
   * and can perform more complex operations than the real-time PCM callback.
   * 
   * IMPORTANT: The samples buffer is shared among all consumers and MUST NOT be modified.
   * If you need to modify the data, create a copy first.
   * 
   * @param samples - Raw PCM audio samples as Float32Array (READ-ONLY)
   * @param frameCount - Number of frames in the samples array
   */
  onAudioData(samples: Float32Array, frameCount: number): void;
}