/**
 * MicInputFactory - Platform-specific MicInput implementation factory.
 * 
 * This factory creates the appropriate MicInput implementation based on the
 * current platform, enabling cross-platform audio capture with a unified interface.
 * 
 * Requirements: 8.3 - Update React Native bridge to use new architecture
 */

import { Platform } from 'react-native';
import type { MicInput } from './types';

/**
 * Platform-specific MicInput implementation that bridges to native code.
 * 
 * This implementation uses React Native's NativeModules to communicate with
 * the platform-specific MicInput implementations (MicInputAndroid, MicInputIOS).
 */
class ReactNativeMicInput implements MicInput {
  private isActive: boolean = false;

  async start(_config: import('./types').MicInputConfig, onPCM: (samples: Float32Array, frameCount: number) => void): Promise<void> {
    if (this.isActive) {
      throw new Error('MicInput is already running');
    }

    // Store callback for potential future use
    this.updateCallback(onPCM);
    
    // For now, this is a placeholder implementation
    // In a full implementation, this would:
    // 1. Call native module methods to start platform-specific MicInput
    // 2. Set up event listeners for PCM data from native side
    // 3. Forward PCM data to the callback
    
    // Placeholder: simulate starting
    this.isActive = true;
    
    // TODO: Implement actual native bridge communication
    // Example:
    // await NativeModules.RealtimeAudioAnalyzer.startMicInput(config);
    // this.setupPCMDataListener(onPCM);
  }

  async stop(): Promise<void> {
    if (!this.isActive) {
      return;
    }

    // TODO: Implement actual native bridge communication
    // Example:
    // await NativeModules.RealtimeAudioAnalyzer.stopMicInput();
    // this.removePCMDataListener();
    
    this.isActive = false;
  }

  isRunning(): boolean {
    return this.isActive;
  }

  updateCallback(_onPCM: (samples: Float32Array, frameCount: number) => void): void {
    // TODO: Update native callback if needed
    // In most cases, the native side will continue calling the same bridge method
    // and we just update which callback receives the data
  }

  // TODO: Implement native event listener setup
  // private setupPCMDataListener(callback: (samples: Float32Array, frameCount: number) => void): void {
  //   // Set up React Native event listener for PCM data from native side
  // }
  
  // private removePCMDataListener(): void {
  //   // Remove React Native event listener
  // }
}

/**
 * Create a platform-appropriate MicInput implementation.
 * 
 * @returns MicInput implementation for the current platform
 */
export function createMicInput(): MicInput {
  // For React Native, we always use the bridge implementation
  // The platform-specific logic is handled on the native side
  return new ReactNativeMicInput();
}

/**
 * Check if MicInput is supported on the current platform.
 * 
 * @returns true if MicInput is supported, false otherwise
 */
export function isMicInputSupported(): boolean {
  // MicInput is supported on both iOS and Android
  return Platform.OS === 'ios' || Platform.OS === 'android';
}

/**
 * Get platform-specific MicInput capabilities and limitations.
 * 
 * @returns Object describing platform capabilities
 */
export function getMicInputCapabilities(): {
  supportedSampleRates: number[];
  supportedChannels: number[];
  supportedBufferSizes: number[];
  maxLatency: number;
  platform: string;
} {
  const commonSampleRates = [8000, 16000, 22050, 44100, 48000];
  const commonChannels = [1, 2]; // Mono and stereo
  const commonBufferSizes = [256, 512, 1024, 2048, 4096];

  if (Platform.OS === 'ios') {
    return {
      supportedSampleRates: commonSampleRates,
      supportedChannels: commonChannels,
      supportedBufferSizes: commonBufferSizes,
      maxLatency: 10, // milliseconds
      platform: 'ios'
    };
  } else if (Platform.OS === 'android') {
    return {
      supportedSampleRates: commonSampleRates,
      supportedChannels: commonChannels,
      supportedBufferSizes: commonBufferSizes,
      maxLatency: 20, // milliseconds (typically higher than iOS)
      platform: 'android'
    };
  } else {
    return {
      supportedSampleRates: [],
      supportedChannels: [],
      supportedBufferSizes: [],
      maxLatency: Infinity,
      platform: Platform.OS
    };
  }
}