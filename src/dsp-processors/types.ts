/**
 * DSP Processor types and interfaces.
 * 
 * This module defines the interfaces for digital signal processing components
 * that consume audio data from the audio routing layer.
 */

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