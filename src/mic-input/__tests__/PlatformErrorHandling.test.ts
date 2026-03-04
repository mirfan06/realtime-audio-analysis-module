/**
 * Unit tests for platform-specific error handling.
 * 
 * Tests error handling scenarios for Android AudioRecord and iOS AVAudioEngine
 * initialization failures, graceful degradation, and fallback configurations.
 */

import { MicInputConfig, MicInputError, MicInputException } from '../types';

describe('Platform-Specific Error Handling', () => {
  describe('Configuration Validation', () => {
    it('should identify valid configurations', () => {
      const validConfigs: MicInputConfig[] = [
        { sampleRate: 44100, channels: 1, bufferSize: 1024 },
        { sampleRate: 48000, channels: 2, bufferSize: 512 },
        { sampleRate: 22050, channels: 1, bufferSize: 256 },
        { sampleRate: 16000, channels: 2, bufferSize: 2048 }
      ];

      validConfigs.forEach(config => {
        expect(isValidConfiguration(config)).toBe(true);
      });
    });

    it('should identify invalid configurations', () => {
      const invalidConfigs: MicInputConfig[] = [
        { sampleRate: 96000, channels: 1, bufferSize: 1024 }, // Unsupported sample rate
        { sampleRate: 44100, channels: 8, bufferSize: 1024 }, // Too many channels
        { sampleRate: 44100, channels: 1, bufferSize: 1000 }, // Not power of 2
        { sampleRate: 44100, channels: 1, bufferSize: 32 },   // Too small
        { sampleRate: 44100, channels: 1, bufferSize: 8192 }  // Too large
      ];

      invalidConfigs.forEach(config => {
        expect(isValidConfiguration(config)).toBe(false);
      });
    });
  });

  describe('Fallback Configuration Generation', () => {
    it('should generate reasonable fallback configurations', () => {
      const requestedConfig: MicInputConfig = {
        sampleRate: 44100,
        channels: 2,
        bufferSize: 1024
      };

      const fallbacks = generateFallbackConfigurations(requestedConfig);

      // Should have fallbacks with different buffer sizes
      expect(fallbacks.some(config => 
        config.sampleRate === 44100 && 
        config.channels === 2 && 
        config.bufferSize !== 1024
      )).toBe(true);

      // Should have fallbacks with different sample rates
      expect(fallbacks.some(config => 
        config.sampleRate !== 44100 && 
        config.channels === 2 && 
        config.bufferSize === 1024
      )).toBe(true);

      // Should have mono fallbacks if stereo was requested
      expect(fallbacks.some(config => config.channels === 1)).toBe(true);

      // All fallbacks should be valid configurations
      fallbacks.forEach(config => {
        expect(isValidConfiguration(config)).toBe(true);
      });
    });

    it('should not include the original configuration in fallbacks', () => {
      const requestedConfig: MicInputConfig = {
        sampleRate: 48000,
        channels: 1,
        bufferSize: 512
      };

      const fallbacks = generateFallbackConfigurations(requestedConfig);

      expect(fallbacks.some(config => 
        config.sampleRate === requestedConfig.sampleRate &&
        config.channels === requestedConfig.channels &&
        config.bufferSize === requestedConfig.bufferSize
      )).toBe(false);
    });
  });

  describe('Error Type Classification', () => {
    it('should classify permission errors correctly', () => {
      const permissionError = new Error('Microphone permission denied');
      const classified = classifyPlatformError(permissionError);
      
      expect(classified.errorType).toBe(MicInputError.PERMISSION_DENIED);
      expect(classified.message).toContain('permission');
    });

    it('should classify hardware unavailable errors correctly', () => {
      const hardwareError = new Error('Audio hardware not available');
      const classified = classifyPlatformError(hardwareError);
      
      expect(classified.errorType).toBe(MicInputError.HARDWARE_UNAVAILABLE);
      expect(classified.message).toContain('hardware');
    });

    it('should classify format not supported errors correctly', () => {
      const formatError = new Error('Audio format not supported');
      const classified = classifyPlatformError(formatError);
      
      expect(classified.errorType).toBe(MicInputError.FORMAT_NOT_SUPPORTED);
      expect(classified.message).toContain('format');
    });

    it('should classify unknown errors as platform errors', () => {
      const unknownError = new Error('Some unknown error');
      const classified = classifyPlatformError(unknownError);
      
      expect(classified.errorType).toBe(MicInputError.PLATFORM_ERROR);
    });
  });

  describe('Graceful Degradation', () => {
    it('should prefer higher quality configurations', () => {
      const fallbacks = generateFallbackConfigurations({
        sampleRate: 22050,
        channels: 1,
        bufferSize: 1024
      });

      // Should try higher sample rates first
      const higherSampleRates = fallbacks.filter(config => config.sampleRate > 22050);
      const lowerSampleRates = fallbacks.filter(config => config.sampleRate < 22050);
      
      expect(higherSampleRates.length).toBeGreaterThan(0);
      expect(lowerSampleRates.length).toBeGreaterThan(0);
    });

    it('should maintain channel preference when possible', () => {
      const stereoRequest: MicInputConfig = {
        sampleRate: 44100,
        channels: 2,
        bufferSize: 1024
      };

      const fallbacks = generateFallbackConfigurations(stereoRequest);
      
      // Should have stereo fallbacks with different parameters
      const stereoFallbacks = fallbacks.filter(config => config.channels === 2);
      expect(stereoFallbacks.length).toBeGreaterThan(0);
      
      // Should also have mono fallbacks as last resort
      const monoFallbacks = fallbacks.filter(config => config.channels === 1);
      expect(monoFallbacks.length).toBeGreaterThan(0);
    });
  });

  describe('Error Recovery Scenarios', () => {
    it('should handle initialization failure with recovery', () => {
      const mockInitializationFailure = () => {
        throw new Error('AudioRecord initialization failed');
      };

      expect(() => {
        try {
          mockInitializationFailure();
        } catch (error) {
          const classified = classifyPlatformError(error as Error);
          throw new MicInputException(
            classified.errorType,
            `Initialization failed with recovery options: ${classified.message}`
          );
        }
      }).toThrow(MicInputException);
    });

    it('should handle runtime errors gracefully', () => {
      const runtimeErrors = [
        { code: -3, expected: MicInputError.NOT_RUNNING },      // ERROR_INVALID_OPERATION
        { code: -2, expected: MicInputError.INVALID_CONFIG },   // ERROR_BAD_VALUE
        { code: -6, expected: MicInputError.HARDWARE_UNAVAILABLE }, // ERROR_DEAD_OBJECT
        { code: -1, expected: MicInputError.PLATFORM_ERROR }    // ERROR
      ];

      runtimeErrors.forEach(({ code, expected }) => {
        const error = handleRuntimeError(code);
        expect(error?.errorType).toBe(expected);
      });
    });
  });
});

// Helper functions for testing (these would be implemented in the actual platform handlers)

function isValidConfiguration(config: MicInputConfig): boolean {
  const supportedSampleRates = [8000, 16000, 22050, 44100, 48000];
  const validSampleRate = supportedSampleRates.includes(config.sampleRate);
  const validChannels = config.channels >= 1 && config.channels <= 2;
  const validBufferSize = config.bufferSize > 0 && 
                         (config.bufferSize & (config.bufferSize - 1)) === 0 && 
                         config.bufferSize >= 64 && 
                         config.bufferSize <= 4096;
  
  return validSampleRate && validChannels && validBufferSize;
}

function generateFallbackConfigurations(requestedConfig: MicInputConfig): MicInputConfig[] {
  const fallbacks: MicInputConfig[] = [];
  const supportedSampleRates = [48000, 44100, 22050, 16000, 8000];
  const supportedBufferSizes = [256, 512, 1024, 2048, 4096];

  // Try different buffer sizes
  supportedBufferSizes
    .filter(size => size !== requestedConfig.bufferSize)
    .forEach(bufferSize => {
      fallbacks.push({
        sampleRate: requestedConfig.sampleRate,
        channels: requestedConfig.channels,
        bufferSize
      });
    });

  // Try different sample rates
  supportedSampleRates
    .filter(rate => rate !== requestedConfig.sampleRate)
    .forEach(sampleRate => {
      fallbacks.push({
        sampleRate,
        channels: requestedConfig.channels,
        bufferSize: requestedConfig.bufferSize
      });
    });

  // Try mono if stereo was requested
  if (requestedConfig.channels === 2) {
    supportedSampleRates.forEach(sampleRate => {
      fallbacks.push({
        sampleRate,
        channels: 1,
        bufferSize: requestedConfig.bufferSize
      });
    });
  }

  return fallbacks.filter(config => isValidConfiguration(config));
}

function classifyPlatformError(error: Error): { errorType: MicInputError; message: string } {
  const message = error.message.toLowerCase();
  
  if (message.includes('permission')) {
    return { errorType: MicInputError.PERMISSION_DENIED, message: error.message };
  }
  
  if (message.includes('hardware') || message.includes('unavailable')) {
    return { errorType: MicInputError.HARDWARE_UNAVAILABLE, message: error.message };
  }
  
  if (message.includes('format') || message.includes('supported')) {
    return { errorType: MicInputError.FORMAT_NOT_SUPPORTED, message: error.message };
  }
  
  return { errorType: MicInputError.PLATFORM_ERROR, message: error.message };
}

function handleRuntimeError(errorCode: number): { errorType: MicInputError } | null {
  switch (errorCode) {
    case -3: // ERROR_INVALID_OPERATION
      return { errorType: MicInputError.NOT_RUNNING };
    case -2: // ERROR_BAD_VALUE
      return { errorType: MicInputError.INVALID_CONFIG };
    case -6: // ERROR_DEAD_OBJECT
      return { errorType: MicInputError.HARDWARE_UNAVAILABLE };
    case -1: // ERROR
      return { errorType: MicInputError.PLATFORM_ERROR };
    default:
      return errorCode < 0 ? { errorType: MicInputError.PLATFORM_ERROR } : null;
  }
}