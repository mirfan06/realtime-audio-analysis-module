/**
 * Unit tests for MicInputConfigValidator.
 * 
 * Tests configuration validation logic for sample rates, channels, buffer sizes,
 * and complete configuration validation.
 */

import { 
  DefaultMicInputConfigValidator, 
  defaultConfigValidator, 
  validateMicInputConfig, 
  isValidMicInputConfig 
} from '../MicInputConfigValidator';
import { MicInputConfig, MicInputError, MicInputException } from '../types';

describe('DefaultMicInputConfigValidator', () => {
  let validator: DefaultMicInputConfigValidator;

  beforeEach(() => {
    validator = new DefaultMicInputConfigValidator();
  });

  describe('validateSampleRate', () => {
    it('should accept supported sample rates', () => {
      const supportedRates = [8000, 16000, 22050, 44100, 48000];
      
      supportedRates.forEach(rate => {
        expect(validator.validateSampleRate(rate)).toBe(true);
      });
    });

    it('should reject unsupported sample rates', () => {
      const unsupportedRates = [11025, 32000, 96000, 192000, 0, -44100];
      
      unsupportedRates.forEach(rate => {
        expect(validator.validateSampleRate(rate)).toBe(false);
      });
    });
  });

  describe('validateChannels', () => {
    it('should accept mono and stereo', () => {
      expect(validator.validateChannels(1)).toBe(true); // Mono
      expect(validator.validateChannels(2)).toBe(true); // Stereo
    });

    it('should reject invalid channel counts', () => {
      const invalidChannels = [0, 3, 4, 8, -1, 1.5];
      
      invalidChannels.forEach(channels => {
        expect(validator.validateChannels(channels)).toBe(false);
      });
    });
  });

  describe('validateBufferSize', () => {
    it('should accept valid power-of-2 buffer sizes', () => {
      const validSizes = [64, 128, 256, 512, 1024, 2048, 4096];
      
      validSizes.forEach(size => {
        expect(validator.validateBufferSize(size)).toBe(true);
      });
    });

    it('should reject non-power-of-2 buffer sizes', () => {
      const invalidSizes = [100, 200, 300, 500, 1000, 1500, 3000];
      
      invalidSizes.forEach(size => {
        expect(validator.validateBufferSize(size)).toBe(false);
      });
    });

    it('should reject buffer sizes outside valid range', () => {
      const outOfRangeSizes = [32, 8192, 16384, 0, -256];
      
      outOfRangeSizes.forEach(size => {
        expect(validator.validateBufferSize(size)).toBe(false);
      });
    });

    it('should reject non-integer buffer sizes', () => {
      const nonIntegerSizes = [256.5, 512.1, 1024.9];
      
      nonIntegerSizes.forEach(size => {
        expect(validator.validateBufferSize(size)).toBe(false);
      });
    });
  });

  describe('validateConfig', () => {
    it('should accept valid configurations', () => {
      const validConfigs: MicInputConfig[] = [
        { sampleRate: 44100, channels: 1, bufferSize: 1024 },
        { sampleRate: 48000, channels: 2, bufferSize: 512 },
        { sampleRate: 22050, channels: 1, bufferSize: 256 },
        { sampleRate: 16000, channels: 2, bufferSize: 2048 }
      ];

      validConfigs.forEach(config => {
        expect(() => validator.validateConfig(config)).not.toThrow();
      });
    });

    it('should reject configurations with invalid sample rate', () => {
      const config: MicInputConfig = {
        sampleRate: 96000, // Invalid
        channels: 1,
        bufferSize: 1024
      };

      expect(() => validator.validateConfig(config)).toThrow(MicInputException);
      expect(() => validator.validateConfig(config)).toThrow(/Invalid sample rate/);
    });

    it('should reject configurations with invalid channels', () => {
      const config: MicInputConfig = {
        sampleRate: 44100,
        channels: 8, // Invalid
        bufferSize: 1024
      };

      expect(() => validator.validateConfig(config)).toThrow(MicInputException);
      expect(() => validator.validateConfig(config)).toThrow(/Invalid channel count/);
    });

    it('should reject configurations with invalid buffer size', () => {
      const config: MicInputConfig = {
        sampleRate: 44100,
        channels: 1,
        bufferSize: 1000 // Invalid (not power of 2)
      };

      expect(() => validator.validateConfig(config)).toThrow(MicInputException);
      expect(() => validator.validateConfig(config)).toThrow(/Invalid buffer size/);
    });

    it('should provide detailed error messages for multiple validation failures', () => {
      const config: MicInputConfig = {
        sampleRate: 96000, // Invalid
        channels: 8,       // Invalid
        bufferSize: 1000   // Invalid
      };

      expect(() => validator.validateConfig(config)).toThrow(MicInputException);
      
      try {
        validator.validateConfig(config);
      } catch (error) {
        expect(error).toBeInstanceOf(MicInputException);
        const micError = error as MicInputException;
        expect(micError.errorType).toBe(MicInputError.INVALID_CONFIG);
        expect(micError.message).toContain('Invalid sample rate');
        expect(micError.message).toContain('Invalid channel count');
        expect(micError.message).toContain('Invalid buffer size');
      }
    });
  });

  describe('utility methods', () => {
    it('should return supported sample rates', () => {
      const rates = validator.getSupportedSampleRates();
      expect(rates).toEqual([8000, 16000, 22050, 44100, 48000]);
    });

    it('should return supported channel range', () => {
      const range = validator.getSupportedChannelRange();
      expect(range).toEqual({ min: 1, max: 2 });
    });

    it('should return supported buffer size range', () => {
      const range = validator.getSupportedBufferSizeRange();
      expect(range).toEqual({ min: 64, max: 4096 });
    });

    it('should create valid default configuration', () => {
      const config = validator.createDefaultConfig();
      expect(() => validator.validateConfig(config)).not.toThrow();
      expect(config.sampleRate).toBe(44100);
      expect(config.channels).toBe(1);
      expect(config.bufferSize).toBe(1024);
    });
  });
});

describe('convenience functions', () => {
  describe('validateMicInputConfig', () => {
    it('should validate using default validator', () => {
      const validConfig: MicInputConfig = {
        sampleRate: 44100,
        channels: 1,
        bufferSize: 1024
      };

      expect(() => validateMicInputConfig(validConfig)).not.toThrow();
    });

    it('should throw for invalid config', () => {
      const invalidConfig: MicInputConfig = {
        sampleRate: 96000,
        channels: 1,
        bufferSize: 1024
      };

      expect(() => validateMicInputConfig(invalidConfig)).toThrow(MicInputException);
    });
  });

  describe('isValidMicInputConfig', () => {
    it('should return true for valid config', () => {
      const validConfig: MicInputConfig = {
        sampleRate: 44100,
        channels: 1,
        bufferSize: 1024
      };

      expect(isValidMicInputConfig(validConfig)).toBe(true);
    });

    it('should return false for invalid config', () => {
      const invalidConfig: MicInputConfig = {
        sampleRate: 96000,
        channels: 1,
        bufferSize: 1024
      };

      expect(isValidMicInputConfig(invalidConfig)).toBe(false);
    });
  });

  describe('defaultConfigValidator singleton', () => {
    it('should be an instance of DefaultMicInputConfigValidator', () => {
      expect(defaultConfigValidator).toBeInstanceOf(DefaultMicInputConfigValidator);
    });

    it('should validate configurations correctly', () => {
      const validConfig: MicInputConfig = {
        sampleRate: 48000,
        channels: 2,
        bufferSize: 512
      };

      expect(() => defaultConfigValidator.validateConfig(validConfig)).not.toThrow();
    });
  });
});