/**
 * Audio Routing Layer - External routing components for audio data distribution.
 * 
 * This module provides routing and distribution of audio data from microphone
 * capture to multiple consumers. It handles consumer management and isolates
 * consumer failures to prevent them from affecting audio capture.
 */

export { AudioDispatcher } from './AudioDispatcher';
export { LegacyAudioEngineAdapter, type LegacyAnalysisConfig, type LegacyAudioAnalysisEvent, type LegacyAudioAnalysisCallback } from './LegacyAudioEngineAdapter';