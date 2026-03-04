/**
 * Multi-Application Integration Tests
 * 
 * Tests the integration of MicInput with various audio application scenarios:
 * - Tuner application logic
 * - Recorder application requirements
 * - Spectrum analyzer compatibility
 * - dB meter compatibility
 * 
 * **Validates: Requirements 10.1, 10.2, 10.3, 10.4**
 */

import { AudioDispatcher } from '../../audio-routing/AudioDispatcher';
import { RMSProcessor, type RMSResult } from '../../dsp-processors/RMSProcessor';
import { PeakDetector, type PeakResult } from '../../dsp-processors/PeakDetector';
import { LegacyAudioEngineAdapter } from '../../audio-routing/LegacyAudioEngineAdapter';
import { MicInput, MicInputConfig, PCMCallback } from '../../audio-capture/types';
import { AudioConsumer } from '../../dsp-processors/types';

// Mock MicInput implementation for testing
class MockMicInput implements MicInput {
  private running = false;
  private callback: PCMCallback | null = null;

  async start(config: MicInputConfig, onPCM: PCMCallback): Promise<void> {
    this.callback = onPCM;
    this.running = true;
  }

  async stop(): Promise<void> {
    this.running = false;
    this.callback = null;
  }

  isRunning(): boolean {
    return this.running;
  }

  updateCallback(onPCM: PCMCallback): void {
    this.callback = onPCM;
  }

  // Test helper to simulate audio data
  simulateAudioData(samples: Float32Array, frameCount: number): void {
    if (this.callback) {
      this.callback(samples, frameCount);
    }
  }
}

/**
 * Tuner Application Simulator
 * 
 * Simulates a tuner application that needs:
 * - Raw PCM data for pitch detection
 * - Low latency audio capture
 * - Configurable sample rates for different instruments
 */
class TunerApplication implements AudioConsumer {
  private pitchDetectionResults: number[] = [];
  private latencyMeasurements: number[] = [];
  private sampleRate: number = 44100;
  
  constructor(sampleRate: number = 44100) {
    this.sampleRate = sampleRate;
  }

  onAudioData(samples: Float32Array, frameCount: number): void {
    const startTime = performance.now();
    
    // Simulate pitch detection algorithm (simplified autocorrelation)
    const pitch = this.detectPitch(samples, frameCount);
    this.pitchDetectionResults.push(pitch);
    
    // Measure processing latency
    const processingTime = performance.now() - startTime;
    this.latencyMeasurements.push(processingTime);
  }

  private detectPitch(samples: Float32Array, frameCount: number): number {
    // Simplified pitch detection using zero-crossing rate
    let zeroCrossings = 0;
    for (let i = 1; i < frameCount && i < samples.length; i++) {
      if ((samples[i] >= 0) !== (samples[i - 1] >= 0)) {
        zeroCrossings++;
      }
    }
    
    // Estimate fundamental frequency from zero-crossing rate
    const fundamentalFreq = (zeroCrossings * this.sampleRate) / (2 * frameCount);
    return fundamentalFreq;
  }

  getResults(): { pitches: number[]; avgLatency: number; maxLatency: number } {
    const avgLatency = this.latencyMeasurements.length > 0 
      ? this.latencyMeasurements.reduce((a, b) => a + b, 0) / this.latencyMeasurements.length 
      : 0;
    const maxLatency = this.latencyMeasurements.length > 0 
      ? Math.max(...this.latencyMeasurements) 
      : 0;
    
    return {
      pitches: [...this.pitchDetectionResults],
      avgLatency,
      maxLatency
    };
  }

  reset(): void {
    this.pitchDetectionResults = [];
    this.latencyMeasurements = [];
  }
}

/**
 * Recorder Application Simulator
 * 
 * Simulates a recorder application that needs:
 * - Continuous PCM data capture
 * - Buffer management for long recordings
 * - Format conversion capabilities
 */
class RecorderApplication implements AudioConsumer {
  private recordedSamples: Float32Array[] = [];
  private totalSamples: number = 0;
  private isRecording: boolean = false;
  private maxBuffers: number = 100; // Limit for testing

  startRecording(): void {
    this.isRecording = true;
    this.recordedSamples = [];
    this.totalSamples = 0;
  }

  stopRecording(): void {
    this.isRecording = false;
  }

  onAudioData(samples: Float32Array, frameCount: number): void {
    if (!this.isRecording || this.recordedSamples.length >= this.maxBuffers) {
      return;
    }

    // Store a copy of the samples (recorder needs to persist data)
    const samplesCopy = new Float32Array(frameCount);
    for (let i = 0; i < frameCount && i < samples.length; i++) {
      samplesCopy[i] = samples[i];
    }
    
    this.recordedSamples.push(samplesCopy);
    this.totalSamples += frameCount;
  }

  getRecordedData(): { buffers: Float32Array[]; totalSamples: number; duration: number } {
    return {
      buffers: [...this.recordedSamples],
      totalSamples: this.totalSamples,
      duration: this.totalSamples / 44100 // Assume 44.1kHz for duration calculation
    };
  }

  reset(): void {
    this.recordedSamples = [];
    this.totalSamples = 0;
    this.isRecording = false;
  }
}

/**
 * Spectrum Analyzer Application Simulator
 * 
 * Simulates a spectrum analyzer that needs:
 * - FFT processing of audio data
 * - Frequency domain analysis
 * - Real-time spectrum updates
 */
class SpectrumAnalyzerApplication implements AudioConsumer {
  private spectrumData: number[][] = [];
  private fftSize: number = 1024;
  
  constructor(fftSize: number = 1024) {
    this.fftSize = fftSize;
  }

  onAudioData(samples: Float32Array, frameCount: number): void {
    if (frameCount < this.fftSize) {
      return; // Need enough samples for FFT
    }

    // Simulate FFT processing (simplified magnitude spectrum)
    const spectrum = this.computeSpectrum(samples, Math.min(frameCount, this.fftSize));
    this.spectrumData.push(spectrum);
    
    // Keep only recent spectrum data for memory management
    if (this.spectrumData.length > 50) {
      this.spectrumData.shift();
    }
  }

  private computeSpectrum(samples: Float32Array, length: number): number[] {
    // Simplified spectrum computation (magnitude of frequency bins)
    const spectrum: number[] = new Array(length / 2);
    
    for (let i = 0; i < spectrum.length; i++) {
      // Simulate frequency bin magnitude
      let magnitude = 0;
      const binStart = (i * length) / spectrum.length;
      const binEnd = ((i + 1) * length) / spectrum.length;
      
      for (let j = Math.floor(binStart); j < Math.floor(binEnd) && j < samples.length; j++) {
        magnitude += Math.abs(samples[j]);
      }
      
      spectrum[i] = magnitude / (binEnd - binStart);
    }
    
    return spectrum;
  }

  getSpectrumData(): number[][] {
    return [...this.spectrumData];
  }

  getLatestSpectrum(): number[] | null {
    return this.spectrumData.length > 0 ? [...this.spectrumData[this.spectrumData.length - 1]] : null;
  }

  reset(): void {
    this.spectrumData = [];
  }
}

/**
 * dB Meter Application Simulator
 * 
 * Simulates a dB meter that needs:
 * - RMS-based level measurement
 * - Peak level detection
 * - Calibrated dB scale conversion
 */
class DBMeterApplication {
  private rmsProcessor: RMSProcessor;
  private peakDetector: PeakDetector;
  private dbLevels: number[] = [];
  private peakLevels: number[] = [];
  
  constructor() {
    this.rmsProcessor = new RMSProcessor({
      windowSize: 1024,
      useOverlapping: true,
      overlapFactor: 0.75
    });
    
    this.peakDetector = new PeakDetector({
      decayRate: 0.9,
      threshold: 0.001,
      holdTime: 200,
      updateInterval: 10 // Reduced to ensure updates
    });
    
    // Subscribe to processor updates
    this.rmsProcessor.subscribe((result: RMSResult) => {
      const dbLevel = this.convertToDecibels(result.rms);
      this.dbLevels.push(dbLevel);
      
      // Keep only recent measurements
      if (this.dbLevels.length > 100) {
        this.dbLevels.shift();
      }
    });
    
    this.peakDetector.subscribe((result: PeakResult) => {
      const peakDb = this.convertToDecibels(result.peak);
      this.peakLevels.push(peakDb);
      
      // Keep only recent measurements
      if (this.peakLevels.length > 100) {
        this.peakLevels.shift();
      }
    });
  }

  private convertToDecibels(linearValue: number): number {
    if (linearValue <= 0) {
      return -Infinity;
    }
    // Convert to dB relative to full scale (0 dBFS)
    return 20 * Math.log10(linearValue);
  }

  getRMSProcessor(): RMSProcessor {
    return this.rmsProcessor;
  }

  getPeakDetector(): PeakDetector {
    return this.peakDetector;
  }

  getDBLevels(): number[] {
    return [...this.dbLevels];
  }

  getPeakLevels(): number[] {
    return [...this.peakLevels];
  }

  getCurrentLevel(): { rms: number; peak: number } {
    const latestRMS = this.dbLevels.length > 0 ? this.dbLevels[this.dbLevels.length - 1] : -Infinity;
    // For peak, use the maximum of recent values if available, otherwise -Infinity
    const latestPeak = this.peakLevels.length > 0 ? 
      Math.max(...this.peakLevels.slice(-5)) : // Use max of last 5 values
      -Infinity;
    
    return { rms: latestRMS, peak: latestPeak };
  }

  reset(): void {
    this.dbLevels = [];
    this.peakLevels = [];
    this.rmsProcessor.reset();
    this.peakDetector.reset();
  }
}

describe('Multi-Application Integration Tests', () => {
  let mockMicInput: MockMicInput;
  let audioDispatcher: AudioDispatcher;

  beforeEach(() => {
    mockMicInput = new MockMicInput();
    audioDispatcher = new AudioDispatcher(mockMicInput);
  });

  describe('Tuner Application Integration', () => {
    it('should work with tuner application logic', async () => {
      const tuner = new TunerApplication(44100);
      audioDispatcher.addConsumer(tuner);

      const config: MicInputConfig = {
        sampleRate: 44100,
        channels: 1,
        bufferSize: 1024
      };

      await audioDispatcher.start(config);

      // Simulate audio data with known frequency content
      const testFreq = 440; // A4 note
      const sampleRate = 44100;
      const frameCount = 1024;
      const samples = new Float32Array(frameCount);
      
      // Generate sine wave at test frequency
      for (let i = 0; i < frameCount; i++) {
        samples[i] = 0.5 * Math.sin(2 * Math.PI * testFreq * i / sampleRate);
      }

      // Send multiple buffers to get stable pitch detection
      for (let i = 0; i < 10; i++) {
        mockMicInput.simulateAudioData(samples, frameCount);
      }

      const results = tuner.getResults();
      
      // Verify tuner received and processed data
      expect(results.pitches.length).toBeGreaterThan(0);
      expect(results.avgLatency).toBeLessThan(10); // Should be low latency
      expect(results.maxLatency).toBeLessThan(50); // Maximum acceptable latency
      
      // Verify pitch detection is working (should detect frequency near 440 Hz)
      const avgPitch = results.pitches.reduce((a, b) => a + b, 0) / results.pitches.length;
      expect(avgPitch).toBeGreaterThan(400);
      expect(avgPitch).toBeLessThan(500);

      await audioDispatcher.stop();
    });

    it('should support different sample rates for various instruments', async () => {
      const configs = [
        { sampleRate: 22050, expectedLatency: 15 },
        { sampleRate: 44100, expectedLatency: 10 },
        { sampleRate: 48000, expectedLatency: 8 }
      ];

      for (const { sampleRate, expectedLatency } of configs) {
        const tuner = new TunerApplication(sampleRate);
        const freshDispatcher = new AudioDispatcher(new MockMicInput());
        freshDispatcher.addConsumer(tuner);

        const config: MicInputConfig = {
          sampleRate,
          channels: 1,
          bufferSize: 512
        };

        await freshDispatcher.start(config);

        // Generate test signal
        const samples = new Float32Array(512);
        for (let i = 0; i < 512; i++) {
          samples[i] = 0.3 * Math.sin(2 * Math.PI * 220 * i / sampleRate); // A3 note
        }

        (freshDispatcher as any).micInput.simulateAudioData(samples, 512);

        const results = tuner.getResults();
        expect(results.avgLatency).toBeLessThan(expectedLatency);

        await freshDispatcher.stop();
      }
    });
  });

  describe('Recorder Application Integration', () => {
    it('should work with recorder application requirements', async () => {
      const recorder = new RecorderApplication();
      audioDispatcher.addConsumer(recorder);

      const config: MicInputConfig = {
        sampleRate: 44100,
        channels: 1,
        bufferSize: 1024
      };

      await audioDispatcher.start(config);
      recorder.startRecording();

      // Simulate continuous audio recording
      const bufferCount = 20;
      const frameCount = 1024;
      
      for (let bufferIndex = 0; bufferIndex < bufferCount; bufferIndex++) {
        const samples = new Float32Array(frameCount);
        
        // Generate unique content for each buffer
        for (let i = 0; i < frameCount; i++) {
          samples[i] = 0.1 * Math.sin(2 * Math.PI * (100 + bufferIndex * 10) * i / 44100);
        }
        
        mockMicInput.simulateAudioData(samples, frameCount);
      }

      recorder.stopRecording();
      const recordedData = recorder.getRecordedData();

      // Verify recording captured data correctly
      expect(recordedData.buffers.length).toBe(bufferCount);
      expect(recordedData.totalSamples).toBe(bufferCount * frameCount);
      expect(recordedData.duration).toBeCloseTo((bufferCount * frameCount) / 44100, 2);

      // Verify data integrity (each buffer should be different)
      for (let i = 1; i < recordedData.buffers.length; i++) {
        const buffer1 = recordedData.buffers[i - 1];
        const buffer2 = recordedData.buffers[i];
        
        // Buffers should be different (different frequency content)
        let identical = true;
        for (let j = 0; j < Math.min(buffer1.length, buffer2.length, 10); j++) {
          if (Math.abs(buffer1[j] - buffer2[j]) > 0.001) {
            identical = false;
            break;
          }
        }
        expect(identical).toBe(false);
      }

      await audioDispatcher.stop();
    });

    it('should handle long recording sessions with buffer management', async () => {
      const recorder = new RecorderApplication();
      audioDispatcher.addConsumer(recorder);

      const config: MicInputConfig = {
        sampleRate: 44100,
        channels: 1,
        bufferSize: 512
      };

      await audioDispatcher.start(config);
      recorder.startRecording();

      // Simulate long recording (more than maxBuffers limit)
      const bufferCount = 150; // Exceeds maxBuffers limit of 100
      const frameCount = 512;
      
      for (let i = 0; i < bufferCount; i++) {
        const samples = new Float32Array(frameCount);
        samples.fill(0.1 * Math.random()); // Random content
        mockMicInput.simulateAudioData(samples, frameCount);
      }

      const recordedData = recorder.getRecordedData();

      // Should respect buffer limit
      expect(recordedData.buffers.length).toBeLessThanOrEqual(100);
      expect(recordedData.totalSamples).toBeLessThanOrEqual(100 * frameCount);

      await audioDispatcher.stop();
    });
  });

  describe('Spectrum Analyzer Integration', () => {
    it('should work with spectrum analyzer compatibility', async () => {
      const spectrumAnalyzer = new SpectrumAnalyzerApplication(1024);
      audioDispatcher.addConsumer(spectrumAnalyzer);

      const config: MicInputConfig = {
        sampleRate: 44100,
        channels: 1,
        bufferSize: 1024
      };

      await audioDispatcher.start(config);

      // Generate test signal with multiple frequency components
      const frameCount = 1024;
      const samples = new Float32Array(frameCount);
      
      for (let i = 0; i < frameCount; i++) {
        // Mix of 440Hz and 880Hz (A4 and A5)
        samples[i] = 0.3 * Math.sin(2 * Math.PI * 440 * i / 44100) +
                     0.2 * Math.sin(2 * Math.PI * 880 * i / 44100);
      }

      // Send multiple buffers for spectrum analysis
      for (let i = 0; i < 10; i++) {
        mockMicInput.simulateAudioData(samples, frameCount);
      }

      const spectrumData = spectrumAnalyzer.getSpectrumData();
      const latestSpectrum = spectrumAnalyzer.getLatestSpectrum();

      // Verify spectrum analyzer processed data
      expect(spectrumData.length).toBeGreaterThan(0);
      expect(latestSpectrum).not.toBeNull();
      expect(latestSpectrum!.length).toBe(512); // Half of FFT size

      // Verify spectrum contains expected frequency content
      // (This is a simplified check - real FFT would show peaks at specific bins)
      const avgMagnitude = latestSpectrum!.reduce((a, b) => a + b, 0) / latestSpectrum!.length;
      expect(avgMagnitude).toBeGreaterThan(0);

      await audioDispatcher.stop();
    });

    it('should handle different FFT sizes', async () => {
      const fftSizes = [512, 1024, 2048];
      
      for (const fftSize of fftSizes) {
        const spectrumAnalyzer = new SpectrumAnalyzerApplication(fftSize);
        const freshDispatcher = new AudioDispatcher(new MockMicInput());
        freshDispatcher.addConsumer(spectrumAnalyzer);

        const config: MicInputConfig = {
          sampleRate: 44100,
          channels: 1,
          bufferSize: fftSize
        };

        await freshDispatcher.start(config);

        const samples = new Float32Array(fftSize);
        samples.fill(0.1);
        (freshDispatcher as any).micInput.simulateAudioData(samples, fftSize);

        const latestSpectrum = spectrumAnalyzer.getLatestSpectrum();
        expect(latestSpectrum).not.toBeNull();
        expect(latestSpectrum!.length).toBe(fftSize / 2);

        await freshDispatcher.stop();
      }
    });
  });

  describe('dB Meter Integration', () => {
    it('should work with dB meter compatibility', async () => {
      const dbMeter = new DBMeterApplication();
      
      // Add dB meter processors to dispatcher
      audioDispatcher.addConsumer(dbMeter.getRMSProcessor());
      audioDispatcher.addConsumer(dbMeter.getPeakDetector());

      const config: MicInputConfig = {
        sampleRate: 44100,
        channels: 1,
        bufferSize: 1024
      };

      await audioDispatcher.start(config);

      // Generate test signal with known amplitude
      const frameCount = 1024;
      const testAmplitudes = [0.1, 0.5, 0.8]; // Different signal levels
      
      for (const amplitude of testAmplitudes) {
        const samples = new Float32Array(frameCount);
        
        for (let i = 0; i < frameCount; i++) {
          samples[i] = amplitude * Math.sin(2 * Math.PI * 1000 * i / 44100);
        }
        
        // Send multiple buffers to get stable measurements
        for (let i = 0; i < 20; i++) {
          mockMicInput.simulateAudioData(samples, frameCount);
        }
      }

      const dbLevels = dbMeter.getDBLevels();
      const peakLevels = dbMeter.getPeakLevels();
      const currentLevel = dbMeter.getCurrentLevel();

      // Verify dB meter processed data
      expect(dbLevels.length).toBeGreaterThan(0);
      expect(peakLevels.length).toBeGreaterThan(0);
      
      // Verify dB conversion is working (should be negative values for signals < 1.0)
      expect(currentLevel.rms).toBeLessThan(0); // Should be negative dB
      expect(currentLevel.peak).toBeLessThan(0); // Should be negative dB
      expect(currentLevel.rms).toBeGreaterThan(-60); // Should not be too quiet
      expect(currentLevel.peak).toBeGreaterThan(-60); // Should not be too quiet

      await audioDispatcher.stop();
    });

    it('should provide accurate dB measurements for different signal levels', async () => {
      const dbMeter = new DBMeterApplication();
      
      audioDispatcher.addConsumer(dbMeter.getRMSProcessor());
      audioDispatcher.addConsumer(dbMeter.getPeakDetector());

      const config: MicInputConfig = {
        sampleRate: 44100,
        channels: 1,
        bufferSize: 1024
      };

      await audioDispatcher.start(config);

      // Test with quiet signal
      let samples = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) {
        samples[i] = 0.01 * Math.sin(2 * Math.PI * 1000 * i / 44100); // -40 dBFS
      }
      
      for (let i = 0; i < 30; i++) {
        mockMicInput.simulateAudioData(samples, 1024);
      }
      
      // Wait a bit for processing
      await new Promise(resolve => setTimeout(resolve, 50));
      
      const quietLevel = dbMeter.getCurrentLevel();
      
      // Reset and test with loud signal
      dbMeter.reset();
      samples = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) {
        samples[i] = 0.5 * Math.sin(2 * Math.PI * 1000 * i / 44100); // ~-6 dBFS
      }
      
      for (let i = 0; i < 30; i++) {
        mockMicInput.simulateAudioData(samples, 1024);
      }
      
      // Wait a bit for processing
      await new Promise(resolve => setTimeout(resolve, 100)); // Increased wait time
      
      const loudLevel = dbMeter.getCurrentLevel();

      // Loud signal should have higher dB level than quiet signal
      expect(loudLevel.rms).toBeGreaterThan(quietLevel.rms);
      expect(loudLevel.peak).toBeGreaterThan(quietLevel.peak);
      
      // Verify reasonable dB ranges
      expect(quietLevel.rms).toBeLessThan(-30); // Quiet signal
      expect(loudLevel.rms).toBeGreaterThan(-20); // Loud signal

      await audioDispatcher.stop();
    });
  });

  describe('Multi-Application Concurrent Usage', () => {
    it('should support multiple applications simultaneously', async () => {
      // Create all application types
      const tuner = new TunerApplication(44100);
      const recorder = new RecorderApplication();
      const spectrumAnalyzer = new SpectrumAnalyzerApplication(1024);
      const dbMeter = new DBMeterApplication();

      // Add all consumers to dispatcher
      audioDispatcher.addConsumer(tuner);
      audioDispatcher.addConsumer(recorder);
      audioDispatcher.addConsumer(spectrumAnalyzer);
      audioDispatcher.addConsumer(dbMeter.getRMSProcessor());
      audioDispatcher.addConsumer(dbMeter.getPeakDetector());

      const config: MicInputConfig = {
        sampleRate: 44100,
        channels: 1,
        bufferSize: 1024
      };

      await audioDispatcher.start(config);
      recorder.startRecording();

      // Generate test signal
      const frameCount = 1024;
      const samples = new Float32Array(frameCount);
      
      for (let i = 0; i < frameCount; i++) {
        samples[i] = 0.3 * Math.sin(2 * Math.PI * 440 * i / 44100);
      }

      // Send data to all applications simultaneously
      for (let i = 0; i < 15; i++) {
        mockMicInput.simulateAudioData(samples, frameCount);
      }

      recorder.stopRecording();

      // Verify all applications received and processed data
      const tunerResults = tuner.getResults();
      const recordedData = recorder.getRecordedData();
      const spectrumData = spectrumAnalyzer.getSpectrumData();
      const dbLevels = dbMeter.getDBLevels();

      expect(tunerResults.pitches.length).toBeGreaterThan(0);
      expect(recordedData.buffers.length).toBeGreaterThan(0);
      expect(spectrumData.length).toBeGreaterThan(0);
      expect(dbLevels.length).toBeGreaterThan(0);

      // Verify no interference between applications
      expect(audioDispatcher.getConsumerCount()).toBe(5); // All consumers registered
      expect(tunerResults.avgLatency).toBeLessThan(20); // Still low latency with multiple consumers

      await audioDispatcher.stop();
    });

    it('should isolate application failures', async () => {
      // Create a failing consumer
      class FailingConsumer implements AudioConsumer {
        onAudioData(_samples: Float32Array, _frameCount: number): void {
          throw new Error('Simulated consumer failure');
        }
      }

      const tuner = new TunerApplication(44100);
      const failingConsumer = new FailingConsumer();
      const recorder = new RecorderApplication();

      audioDispatcher.addConsumer(tuner);
      audioDispatcher.addConsumer(failingConsumer);
      audioDispatcher.addConsumer(recorder);

      const config: MicInputConfig = {
        sampleRate: 44100,
        channels: 1,
        bufferSize: 1024
      };

      await audioDispatcher.start(config);
      recorder.startRecording();

      const samples = new Float32Array(1024);
      samples.fill(0.1);

      // This should not throw despite failing consumer
      expect(() => {
        for (let i = 0; i < 5; i++) {
          mockMicInput.simulateAudioData(samples, 1024);
        }
      }).not.toThrow();

      recorder.stopRecording();

      // Working consumers should still function
      const tunerResults = tuner.getResults();
      const recordedData = recorder.getRecordedData();

      expect(tunerResults.pitches.length).toBeGreaterThan(0);
      expect(recordedData.buffers.length).toBeGreaterThan(0);

      await audioDispatcher.stop();
    });
  });

  describe('Legacy API Compatibility', () => {
    it('should maintain compatibility with existing audio analysis APIs', async () => {
      const legacyAdapter = new LegacyAudioEngineAdapter(mockMicInput);
      
      // Test legacy API methods
      expect(typeof legacyAdapter.startAnalysis).toBe('function');
      expect(typeof legacyAdapter.stopAnalysis).toBe('function');
      expect(typeof legacyAdapter.isAnalyzing).toBe('function');
      expect(typeof legacyAdapter.addListener).toBe('function');

      // Test legacy configuration
      const legacyConfig = {
        fftSize: 2048,
        sampleRate: 44100,
        smoothing: 0.8,
        enableTimeData: true
      };

      await legacyAdapter.startAnalysis(legacyConfig);
      expect(await legacyAdapter.isAnalyzing()).toBe(true);

      // Test event emission
      let eventReceived = false;
      legacyAdapter.addListener((event) => {
        expect(event).toHaveProperty('volume');
        expect(event).toHaveProperty('peak');
        expect(event).toHaveProperty('timeData');
        expect(event).toHaveProperty('timestamp');
        eventReceived = true;
      });

      // Simulate audio data to trigger events
      const samples = new Float32Array(2048);
      for (let i = 0; i < 2048; i++) {
        samples[i] = 0.2 * Math.sin(2 * Math.PI * 1000 * i / 44100);
      }

      mockMicInput.simulateAudioData(samples, 2048);

      // Wait for event processing
      await new Promise(resolve => setTimeout(resolve, 100));

      expect(eventReceived).toBe(true);

      await legacyAdapter.stopAnalysis();
      expect(await legacyAdapter.isAnalyzing()).toBe(false);
    });
  });
});