/**
 * MicInputConfigValidator - Configuration validation for microphone input.
 * 
 * This module provides validation logic for MicInput configurations to ensure
 * they are compatible with platform capabilities and hardware limitations.
 * 
 * Requirements: 6.5 - Configuration validation and error handling
 */

import type { MicInputConfig, MicInputConfigValidator } from './types';

/**
 * Default implementation of MicInputConfigValidator with common validation rules.
 * 
 * This validator implements reasonable defaults that work across most platforms
 * and can be extended or replaced with platform-specific validators.
 */
export class DefaultMicInputConfigValidator implements MicInputConfigValidator {
  private readonly supportedSampleRates: number[] = [8000, 16000, 22050, 44100, 48000];
  private readonly supportedChannels: number[] = [1, 2]; // Mono and stereo
  private readonly minBufferSize: number = 64;
  private readonly maxBufferSize: number = 8192;

  /**
   * Validate sample rate against supported values.
   * 
   * @param rate - Sample rate to validate
   * @returns true if sample rate is supported, false otherwise
   */
  validateSampleRate(rate: number): boolean {
    return this.supportedSampleRates.includes(rate);
  }

  /**
   * Validate channel count against supported values.
   * 
   * @param channels - Number of channels to validate
   * @returns true if channel count is supported, false otherwise
   */
  validateChannels(channels: number): boolean {
    return this.supportedChannels.includes(channels);
  }

  /**
   * Validate buffer size against supported values.
   * 
   * Buffer size must be a power of 2 and within reasonable bounds.
   * 
   * @param size - Buffer size to validate
   * @returns true if buffer size is supported, false otherwise
   */
  validateBufferSize(size: number): boolean {
    // Check if it's within bounds
    if (size < this.minBufferSize || size > this.maxBufferSize) {
      return false;
    }

    // Check if it's a power of 2
    return (size & (size - 1)) === 0;
  }

  /**
   * Validate a complete MicInput configuration.
   * 
   * @param config - Configuration to validate
   * @returns true if configuration is valid, false otherwise
   */
  validateConfig(config: MicInputConfig): boolean {
    return (
      this.validateSampleRate(config.sampleRate) &&
      this.validateChannels(config.channels) &&
      this.validateBufferSize(config.bufferSize)
    );
  }

  /**
   * Get detailed validation results for a configuration.
   * 
   * @param config - Configuration to validate
   * @returns Object with validation results and error messages
   */
  getValidationResults(config: MicInputConfig): {
    isValid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    if (!this.validateSampleRate(config.sampleRate)) {
      errors.push(`Unsupported sample rate: ${config.sampleRate}. Supported rates: ${this.supportedSampleRates.join(', ')}`);
    }

    if (!this.validateChannels(config.channels)) {
      errors.push(`Unsupported channel count: ${config.channels}. Supported channels: ${this.supportedChannels.join(', ')}`);
    }

    if (!this.validateBufferSize(config.bufferSize)) {
      errors.push(`Invalid buffer size: ${config.bufferSize}. Must be a power of 2 between ${this.minBufferSize} and ${this.maxBufferSize}`);
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }
}

/**
 * Default validator instance for common use cases.
 */
export const defaultConfigValidator = new DefaultMicInputConfigValidator();

/**
 * Validate a MicInput configuration using the default validator.
 * 
 * @param config - Configuration to validate
 * @returns true if configuration is valid, false otherwise
 */
export function validateMicInputConfig(config: MicInputConfig): boolean {
  return defaultConfigValidator.validateConfig(config);
}

/**
 * Check if a MicInput configuration is valid using the default validator.
 * 
 * This is an alias for validateMicInputConfig for better readability.
 * 
 * @param config - Configuration to validate
 * @returns true if configuration is valid, false otherwise
 */
export function isValidMicInputConfig(config: MicInputConfig): boolean {
  return validateMicInputConfig(config);
}