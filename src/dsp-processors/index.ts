/**
 * DSP Processors - External digital signal processing components.
 * 
 * This module provides DSP processing components that operate on audio data
 * received from the audio routing layer. These processors are completely
 * decoupled from microphone capture and can be used with any audio source.
 */

export * from './types';
export { RMSProcessor, type RMSResult, type RMSUpdateCallback, type RMSProcessorConfig } from './RMSProcessor';
export { PeakDetector, type PeakResult, type PeakUpdateCallback, type PeakDetectorConfig } from './PeakDetector';