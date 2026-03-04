/**
 * Audio Capture Layer - Clean abstraction for cross-platform microphone capture.
 * 
 * This module provides ONLY microphone capture functionality with no DSP processing,
 * routing, or orchestration logic. It enables reusable microphone input across 
 * different audio applications.
 */

export * from './types';
export { createMicInput, isMicInputSupported, getMicInputCapabilities } from './MicInputFactory';
export { 
  DefaultMicInputConfigValidator, 
  defaultConfigValidator, 
  validateMicInputConfig, 
  isValidMicInputConfig 
} from './MicInputConfigValidator';