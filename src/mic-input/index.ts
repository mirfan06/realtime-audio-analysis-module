/**
 * Microphone Input Layer - Clean abstraction for cross-platform audio capture.
 * 
 * This module provides a clean separation between audio capture and DSP processing,
 * enabling reusable microphone input across different audio applications.
 */

// Audio Capture Layer - ONLY microphone capture functionality
export * from '../audio-capture';

// DSP Processors - External digital signal processing components
export * from '../dsp-processors';

// Audio Routing - External routing and distribution components
export * from '../audio-routing';

// Legacy utilities (to be moved to appropriate modules)
export { LockFreeRingBuffer, AudioRingBuffer, AudioFrame } from './LockFreeRingBuffer';
export { AtomicCallback, AtomicPCMCallback, LockFreeEventEmitter, PCMCallbackFunction } from './AtomicCallback';