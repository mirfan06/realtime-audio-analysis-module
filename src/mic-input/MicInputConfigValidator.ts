/**
 * Configuration validator for MicInput configurations.
 * 
 * This validator ensures that MicInput configurations are valid and supported
 * by the underlying audio hardware and platform constraints.
 * 
 * Requirements: 6.5
 */

import { MicInputConfig, MicInputConfigValidator, MicInputError, MicInputException } from './types';

/**
 * Default implementation of MicInputConfigValidator.
 * 
 * Validates configurations against common platform constraints and
 * reasonable ranges for audio capture parameters.
 */
export class DefaultMicInputConfigValidator implements MicInputConfigValidator {
  /** Supported sample rates in Hz */
  private static readonly SUPPORTED_SAMPLE_RATES = [
    8000,   // Telephone quality
    16000,  // Wideband speech
    22050,  // Half of CD quality
    44100,  // CD quality
    48000   // Professional audio
  ];

  /** Minimum supported channels */
  private static readonly MIN_CHANNELS = 1;

  /** Maximum supported channels (mono/stereo only) */
  private static readonly MAX_CHANNELS = 2;

  /** Minimum buffer size in frames */
  private static readonly MIN_BUFFER_SIZE = 64;

  /** Maximum buffer size in frames */
  private static readonly MAX_BUFFER_SIZE = 4096;

  /**
   * Validate sample rate against supported values.
   * 
   * @param rate - Sample rate to validate
   * @returns true if sample rate is supported, false otherwise
   */
  validateSampleRate(rate: number): boolean {
    return DefaultMicInputConfigValidator.SUPPORTED_SAMPLE_RATES.includes(rate);
  }

  /**
   * Validate channel count against supported values.
   * 
   * Only mono (1) and stereo (2) are supported to maintain simplicity
   * and compatibility across platforms.
   * 
   * @param channels - Number of channels to validate
   * @returns true if channel count is supported, false otherwise
   */
  validateChannels(channels: number): boolean {
    return Number.isInteger(channels) && 
           channels >= DefaultMicInputConfigValidator.MIN_CHANNELS && 
           channels <= DefaultMicInputConfigValidator.MAX_CHANNELS;
  }

  /**
   * Validate buffer size against supported values.
   * 
   * Buffer size must be:
   * - A power of 2 (for efficient FFT processing)
   * - Within reasonable range (64-4096 frames)
   * - Positive integer
   * 
   * @param size - Buffer size to validate
   * @returns true if buffer size is supported, false otherwise
   */
  validateBufferSize(size: number): boolean {
    if (!Number.isInteger(size) || size <= 0) {
      return false;
    }

    // Check if it's a power of 2
    const isPowerOfTwo = (size & (size - 1)) === 0;
    if (!isPowerOfTwo) {
      return false;
    }

    // Check range
    return size >= DefaultMicInputConfigValidator.MIN_BUFFER_SIZE && 
           size <= DefaultMicInputConfigValidator.MAX_BUFFER_SIZE;
  }

  /**
   * Validate a complete MicInput configuration.
   * 
   * @param config - Configuration to validate
   * @throws MicInputException if configuration is invalid
   */
  validateConfig(config: MicInputConfig): void {
    const errors: string[] = [];

    if (!this.validateSampleRate(config.sampleRate)) {
      errors.push(`Invalid sample rate: ${config.sampleRate}. Supported rates: ${DefaultMicInputConfigValidator.SUPPORTED_SAMPLE_RATES.join(', ')}`);
    }

    if (!this.validateChannels(config.channels)) {
      errors.push(`Invalid channel count: ${config.channels}. Supported: ${DefaultMicInputConfigValidator.MIN_CHANNELS}-${DefaultMicInputConfigValidator.MAX_CHANNELS} (mono/stereo only)`);
    }

    if (!this.validateBufferSize(config.bufferSize)) {
      errors.push(`Invalid buffer size: ${config.bufferSize}. Must be power of 2 between ${DefaultMicInputConfigValidator.MIN_BUFFER_SIZE}-${DefaultMicInputConfigValidator.MAX_BUFFER_SIZE}`);
    }

    if (errors.length > 0) {
      throw new MicInputException(
        MicInputError.INVALID_CONFIG,
        `Configuration validation failed: ${errors.join('; ')}`
      );
    }
  }

  /**
   * Get supported sample rates.
   * 
   * @returns Array of supported sample rates in Hz
   */
  getSupportedSampleRates(): number[] {
    return [...DefaultMicInputConfigValidator.SUPPORTED_SAMPLE_RATES];
  }

  /**
   * Get supported channel range.
   * 
   * @returns Object with min and max supported channels
   */
  getSupportedChannelRange(): { min: number; max: number } {
    return {
      min: DefaultMicInputConfigValidator.MIN_CHANNELS,
      max: DefaultMicInputConfigValidator.MAX_CHANNELS
    };
  }

  /**
   * Get supported buffer size range.
   * 
   * @returns Object with min and max supported buffer sizes
   */
  getSupportedBufferSizeRange(): { min: number; max: number } {
    return {
      min: DefaultMicInputConfigValidator.MIN_BUFFER_SIZE,
      max: DefaultMicInputConfigValidator.MAX_BUFFER_SIZE
    };
  }

  /**
   * Create a valid default configuration.
   * 
   * @returns A valid MicInputConfig with sensible defaults
   */
  createDefaultConfig(): MicInputConfig {
    return {
      sampleRate: 44100,  // CD quality
      channels: 1,        // Mono
      bufferSize: 1024    // Good balance of latency and efficiency
    };
  }
}

/**
 * Singleton instance of the default config validator.
 */
export const defaultConfigValidator = new DefaultMicInputConfigValidator();

/**
 * Convenience function to validate a MicInput configuration.
 * 
 * @param config - Configuration to validate
 * @throws MicInputException if configuration is invalid
 */
export function validateMicInputConfig(config: MicInputConfig): void {
  defaultConfigValidator.validateConfig(config);
}

/**
 * Convenience function to check if a configuration is valid without throwing.
 * 
 * @param config - Configuration to check
 * @returns true if configuration is valid, false otherwise
 */
export function isValidMicInputConfig(config: MicInputConfig): boolean {
  try {
    validateMicInputConfig(config);
    return true;
  } catch {
    return false;
  }
}