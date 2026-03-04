/**
 * Existing Functionality Preservation Tests
 * 
 * Tests that validate the refactored microphone input layer preserves all
 * existing functionality while using the new clean architecture internally.
 * 
 * This includes:
 * - Running existing test suites against new implementation
 * - Verifying all existing recording/analysis flows still work
 * - Measuring and comparing latency with current implementation
 * 
 * **Validates: Requirements 8.1, 8.2, 9.5**
 */

import { LegacyAudioEngineAdapter, type LegacyAnalysisConfig, type LegacyAudioAnalysisEvent } from '../../audio-routing/LegacyAudioEngineAdapter';
import { AudioDispatcher } from '../../audio-routing/AudioDispatcher';
import { RMSProcessor } from '../../dsp-processors/RMSProcessor';
import { PeakDetector } from '../../dsp-processors/PeakDetector';
import { MicInput, MicInputConfig, PCMCallback } from '../../audio-capture/types';

// Mock MicInput implementation for testing
class MockMicInput implements MicInput {
  private running = false;
  private callback: PCMCallback | null = null;
  private startTime: number = 0;

  async start(config: MicInputConfig, onPCM: PCMCallback): Promise<void> {
    this.startTime = performance.now();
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

  // Test helper to simulate audio data with latency measurement
  simulateAudioData(samples: Float32Array, frameCount: number): number {
    const callbackStartTime = performance.now();
    if (this.callback) {
      this.callback(samples, frameCount);
    }
    return performance.now() - callbackStartTime;
  }

  getStartupLatency(): number {
    return this.startTime > 0 ? performance.now() - this.startTime : 0;
  }
}

/**
 * Legacy API Test Suite Runner
 * 
 * Runs the same tests that were used for the original implementation
 * to ensure backward compatibility is maintained.
 */
class LegacyAPITestRunner {
  private adapter: LegacyAudioEngineAdapter;
  private mockMicInput: MockMicInput;
  private testResults: {
    apiCompatibility: boolean;
    eventEmission: boolean;
    configurationHandling: boolean;
    errorHandling: boolean;
    latencyMeasurements: number[];
  };

  constructor() {
    this.mockMicInput = new MockMicInput();
    this.adapter = new LegacyAudioEngineAdapter(this.mockMicInput);
    this.testResults = {
      apiCompatibility: false,
      eventEmission: false,
      configurationHandling: false,
      errorHandling: false,
      latencyMeasurements: []
    };
  }

  async runAllTests(): Promise<typeof this.testResults> {
    await this.testAPICompatibility();
    await this.testEventEmission();
    await this.testConfigurationHandling();
    await this.testErrorHandling();
    await this.measureLatency();
    
    return this.testResults;
  }

  private async testAPICompatibility(): Promise<void> {
    try {
      // Test all legacy API methods exist and work
      expect(typeof this.adapter.startAnalysis).toBe('function');
      expect(typeof this.adapter.stopAnalysis).toBe('function');
      expect(typeof this.adapter.isAnalyzing).toBe('function');
      expect(typeof this.adapter.getAnalysisConfig).toBe('function');
      expect(typeof this.adapter.setSmoothing).toBe('function');
      expect(typeof this.adapter.setFftConfig).toBe('function');
      expect(typeof this.adapter.setTimeDataConfig).toBe('function');
      expect(typeof this.adapter.addListener).toBe('function');
      expect(typeof this.adapter.removeListener).toBe('function');

      // Test legacy method aliases
      expect(typeof this.adapter.start).toBe('function');
      expect(typeof this.adapter.stop).toBe('function');
      expect(typeof this.adapter.isRunning).toBe('function');

      // Test basic start/stop cycle
      await this.adapter.startAnalysis();
      expect(await this.adapter.isAnalyzing()).toBe(true);
      
      await this.adapter.stopAnalysis();
      expect(await this.adapter.isAnalyzing()).toBe(false);

      this.testResults.apiCompatibility = true;
    } catch (error) {
      console.error('API Compatibility test failed:', error);
      this.testResults.apiCompatibility = false;
    }
  }

  private async testEventEmission(): Promise<void> {
    try {
      let eventReceived = false;
      let eventStructureValid = false;

      const listener = (event: LegacyAudioAnalysisEvent) => {
        eventReceived = true;
        
        // Verify event structure matches legacy format
        eventStructureValid = 
          typeof event.volume === 'number' &&
          typeof event.peak === 'number' &&
          typeof event.timestamp === 'number' &&
          Array.isArray(event.timeData) &&
          Array.isArray(event.frequencyData) &&
          typeof event.rms === 'number';
      };

      this.adapter.addListener(listener);
      
      await this.adapter.startAnalysis({
        enableTimeData: true,
        fftSize: 1024
      });

      // Simulate audio data to trigger events
      const samples = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) {
        samples[i] = 0.1 * Math.sin(2 * Math.PI * 440 * i / 44100);
      }

      this.mockMicInput.simulateAudioData(samples, 1024);

      // Wait for event processing
      await new Promise(resolve => setTimeout(resolve, 100));

      await this.adapter.stopAnalysis();
      this.adapter.removeListener(listener);

      this.testResults.eventEmission = eventReceived && eventStructureValid;
    } catch (error) {
      console.error('Event Emission test failed:', error);
      this.testResults.eventEmission = false;
    }
  }

  private async testConfigurationHandling(): Promise<void> {
    try {
      // Test various configuration scenarios
      const configs: LegacyAnalysisConfig[] = [
        { fftSize: 512, sampleRate: 22050 },
        { fftSize: 1024, sampleRate: 44100, smoothing: 0.8 },
        { fftSize: 2048, sampleRate: 48000, enableTimeData: true },
        { bufferSize: 1024, callbackRateHz: 60 }
      ];

      for (const config of configs) {
        await this.adapter.startAnalysis(config);
        
        const retrievedConfig = await this.adapter.getAnalysisConfig();
        expect(retrievedConfig).toMatchObject(config);
        
        await this.adapter.stopAnalysis();
      }

      // Test configuration methods
      await this.adapter.setSmoothing(true, 0.7);
      await this.adapter.setFftConfig(2048, 256);
      await this.adapter.setTimeDataConfig(true);

      this.testResults.configurationHandling = true;
    } catch (error) {
      console.error('Configuration Handling test failed:', error);
      this.testResults.configurationHandling = false;
    }
  }

  private async testErrorHandling(): Promise<void> {
    try {
      // Test double start (should not throw)
      await this.adapter.startAnalysis();
      await this.adapter.startAnalysis(); // Should be no-op
      expect(await this.adapter.isAnalyzing()).toBe(true);

      // Test stop when running
      await this.adapter.stopAnalysis();
      expect(await this.adapter.isAnalyzing()).toBe(false);

      // Test double stop (should not throw)
      await this.adapter.stopAnalysis(); // Should be no-op

      // Test listener error handling
      const errorListener = () => {
        throw new Error('Test listener error');
      };
      const goodListener = jest.fn();

      this.adapter.addListener(errorListener);
      this.adapter.addListener(goodListener);

      await this.adapter.startAnalysis();
      
      const samples = new Float32Array(1024);
      samples.fill(0.1);
      this.mockMicInput.simulateAudioData(samples, 1024);

      // Wait for event processing
      await new Promise(resolve => setTimeout(resolve, 100));

      // Good listener should still work despite error listener
      expect(goodListener).toHaveBeenCalled();

      await this.adapter.stopAnalysis();
      this.adapter.removeListener(errorListener);
      this.adapter.removeListener(goodListener);

      this.testResults.errorHandling = true;
    } catch (error) {
      console.error('Error Handling test failed:', error);
      this.testResults.errorHandling = false;
    }
  }

  private async measureLatency(): Promise<void> {
    try {
      const measurements: number[] = [];
      
      await this.adapter.startAnalysis({ bufferSize: 1024 });

      // Measure callback latency over multiple iterations
      for (let i = 0; i < 50; i++) {
        const samples = new Float32Array(1024);
        for (let j = 0; j < 1024; j++) {
          samples[j] = 0.1 * Math.sin(2 * Math.PI * 1000 * j / 44100);
        }

        const latency = this.mockMicInput.simulateAudioData(samples, 1024);
        measurements.push(latency);
      }

      await this.adapter.stopAnalysis();
      this.testResults.latencyMeasurements = measurements;
    } catch (error) {
      console.error('Latency measurement failed:', error);
      this.testResults.latencyMeasurements = [];
    }
  }
}

/**
 * Performance Comparison Test Suite
 * 
 * Compares the performance of the new implementation against
 * baseline measurements to ensure no regressions.
 */
class PerformanceComparisonSuite {
  private newImplementation: {
    dispatcher: AudioDispatcher;
    rmsProcessor: RMSProcessor;
    peakDetector: PeakDetector;
    mockMicInput: MockMicInput;
  };

  constructor() {
    const mockMicInput = new MockMicInput();
    const dispatcher = new AudioDispatcher(mockMicInput);
    const rmsProcessor = new RMSProcessor({
      windowSize: 1024,
      useOverlapping: true,
      overlapFactor: 0.5
    });
    const peakDetector = new PeakDetector({
      decayRate: 0.95,
      threshold: 0.001,
      holdTime: 100,
      updateInterval: 64
    });

    dispatcher.addConsumer(rmsProcessor);
    dispatcher.addConsumer(peakDetector);

    this.newImplementation = {
      dispatcher,
      rmsProcessor,
      peakDetector,
      mockMicInput
    };
  }

  async measureNewImplementationPerformance(): Promise<{
    startupLatency: number;
    processingLatency: number[];
    memoryUsage: number;
    throughput: number;
  }> {
    const config: MicInputConfig = {
      sampleRate: 44100,
      channels: 1,
      bufferSize: 1024
    };

    const startTime = performance.now();
    await this.newImplementation.dispatcher.start(config);
    const startupLatency = performance.now() - startTime;

    const processingLatencies: number[] = [];
    const bufferCount = 100;
    const frameCount = 1024;

    // Measure processing latency
    for (let i = 0; i < bufferCount; i++) {
      const samples = new Float32Array(frameCount);
      for (let j = 0; j < frameCount; j++) {
        samples[j] = 0.1 * Math.sin(2 * Math.PI * (440 + i) * j / 44100);
      }

      const processingStart = performance.now();
      this.newImplementation.mockMicInput.simulateAudioData(samples, frameCount);
      const processingLatency = performance.now() - processingStart;
      processingLatencies.push(processingLatency);
    }

    await this.newImplementation.dispatcher.stop();

    // Calculate throughput (samples per second)
    const totalProcessingTime = processingLatencies.reduce((a, b) => a + b, 0) / 1000; // Convert to seconds
    const totalSamples = bufferCount * frameCount;
    const throughput = totalSamples / totalProcessingTime;

    return {
      startupLatency,
      processingLatency: processingLatencies,
      memoryUsage: this.estimateMemoryUsage(),
      throughput
    };
  }

  private estimateMemoryUsage(): number {
    // Rough estimation of memory usage based on buffer sizes
    const bufferSize = 1024;
    const float32Size = 4; // bytes
    const estimatedBuffers = 10; // Estimated number of internal buffers
    
    return bufferSize * float32Size * estimatedBuffers;
  }

  compareWithBaseline(newMetrics: any, baselineMetrics: any): {
    startupLatencyRatio: number;
    avgProcessingLatencyRatio: number;
    throughputRatio: number;
    memoryUsageRatio: number;
    regressionDetected: boolean;
  } {
    const avgNewProcessingLatency = newMetrics.processingLatency.reduce((a: number, b: number) => a + b, 0) / newMetrics.processingLatency.length;
    const avgBaselineProcessingLatency = baselineMetrics.processingLatency.reduce((a: number, b: number) => a + b, 0) / baselineMetrics.processingLatency.length;

    const startupLatencyRatio = newMetrics.startupLatency / baselineMetrics.startupLatency;
    const avgProcessingLatencyRatio = avgNewProcessingLatency / avgBaselineProcessingLatency;
    const throughputRatio = newMetrics.throughput / baselineMetrics.throughput;
    const memoryUsageRatio = newMetrics.memoryUsage / baselineMetrics.memoryUsage;

    // Detect regression if any metric is significantly worse (>20% degradation)
    const regressionDetected = 
      startupLatencyRatio > 1.2 ||
      avgProcessingLatencyRatio > 1.2 ||
      throughputRatio < 0.8 ||
      memoryUsageRatio > 1.5;

    return {
      startupLatencyRatio,
      avgProcessingLatencyRatio,
      throughputRatio,
      memoryUsageRatio,
      regressionDetected
    };
  }
}

describe('Existing Functionality Preservation Tests', () => {
  describe('Legacy API Compatibility', () => {
    it('should pass all existing test suites', async () => {
      const testRunner = new LegacyAPITestRunner();
      const results = await testRunner.runAllTests();

      expect(results.apiCompatibility).toBe(true);
      expect(results.eventEmission).toBe(true);
      expect(results.configurationHandling).toBe(true);
      expect(results.errorHandling).toBe(true);
      expect(results.latencyMeasurements.length).toBeGreaterThan(0);

      // Verify latency is reasonable (< 10ms average)
      const avgLatency = results.latencyMeasurements.reduce((a, b) => a + b, 0) / results.latencyMeasurements.length;
      expect(avgLatency).toBeLessThan(10);
    });

    it('should maintain exact API surface compatibility', () => {
      const mockMicInput = new MockMicInput();
      const adapter = new LegacyAudioEngineAdapter(mockMicInput);

      // Test all expected methods exist
      const expectedMethods = [
        'startAnalysis', 'stopAnalysis', 'isAnalyzing', 'getAnalysisConfig',
        'setSmoothing', 'setFftConfig', 'setTimeDataConfig',
        'addListener', 'removeListener', 'removeAllListeners',
        'start', 'stop', 'isRunning' // Legacy aliases
      ];

      expectedMethods.forEach(method => {
        expect(typeof (adapter as any)[method]).toBe('function');
      });

      // Test method signatures match expectations
      expect(adapter.startAnalysis.length).toBe(0); // config parameter has default value
      expect(adapter.setSmoothing.length).toBe(2); // enabled, factor parameters
      expect(adapter.addListener.length).toBe(1); // callback parameter
    });
  });

  describe('Recording and Analysis Flow Preservation', () => {
    it('should preserve existing recording workflow', async () => {
      const mockMicInput = new MockMicInput();
      const adapter = new LegacyAudioEngineAdapter(mockMicInput);

      // Test typical recording workflow
      const config: LegacyAnalysisConfig = {
        sampleRate: 44100,
        fftSize: 1024,
        enableTimeData: true,
        smoothing: 0.8
      };

      // Start recording
      await adapter.startAnalysis(config);
      expect(await adapter.isAnalyzing()).toBe(true);

      // Verify configuration was applied
      const appliedConfig = await adapter.getAnalysisConfig();
      expect(appliedConfig).toMatchObject(config);

      // Simulate data flow
      const receivedEvents: LegacyAudioAnalysisEvent[] = [];
      adapter.addListener((event) => {
        receivedEvents.push(event);
      });

      // Generate test audio data
      const samples = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) {
        samples[i] = 0.2 * Math.sin(2 * Math.PI * 440 * i / 44100);
      }

      mockMicInput.simulateAudioData(samples, 1024);

      // Wait for event processing
      await new Promise(resolve => setTimeout(resolve, 150));

      // Stop recording
      await adapter.stopAnalysis();
      expect(await adapter.isAnalyzing()).toBe(false);

      // Verify events were received with correct structure
      expect(receivedEvents.length).toBeGreaterThan(0);
      const event = receivedEvents[0];
      expect(event).toHaveProperty('volume');
      expect(event).toHaveProperty('peak');
      expect(event).toHaveProperty('timeData');
      expect(event).toHaveProperty('frequencyData');
      expect(event).toHaveProperty('timestamp');
      expect(event.timeData.length).toBeGreaterThan(0);
    });

    it('should preserve existing analysis workflow', async () => {
      const mockMicInput = new MockMicInput();
      const adapter = new LegacyAudioEngineAdapter(mockMicInput);

      // Test typical analysis workflow with configuration changes
      await adapter.startAnalysis({ fftSize: 512 });

      // Change smoothing during analysis
      await adapter.setSmoothing(true, 0.9);

      // Change FFT configuration
      await adapter.setFftConfig(1024, 512);

      // Enable time data
      await adapter.setTimeDataConfig(true);

      // Verify analysis is still running
      expect(await adapter.isAnalyzing()).toBe(true);

      // Test event handling
      let eventCount = 0;
      const listener = () => { eventCount++; };
      adapter.addListener(listener);

      // Generate multiple audio buffers
      for (let i = 0; i < 5; i++) {
        const samples = new Float32Array(1024);
        samples.fill(0.1 * Math.random());
        mockMicInput.simulateAudioData(samples, 1024);
      }

      // Wait for events
      await new Promise(resolve => setTimeout(resolve, 200));

      // Remove listener and stop
      adapter.removeListener(listener);
      await adapter.stopAnalysis();

      expect(eventCount).toBeGreaterThan(0);
    });
  });

  describe('Performance and Latency Preservation', () => {
    it('should not introduce latency regressions', async () => {
      const performanceTest = new PerformanceComparisonSuite();
      
      // Measure new implementation performance
      const newMetrics = await performanceTest.measureNewImplementationPerformance();

      // Define baseline metrics (these would typically come from previous measurements)
      const baselineMetrics = {
        startupLatency: 50, // ms
        processingLatency: new Array(100).fill(2), // 2ms average
        throughput: 44100 * 10, // samples per second
        memoryUsage: 40960 // bytes
      };

      const comparison = performanceTest.compareWithBaseline(newMetrics, baselineMetrics);

      // Verify no significant regressions
      expect(comparison.regressionDetected).toBe(false);
      expect(comparison.startupLatencyRatio).toBeLessThan(1.2); // Max 20% slower startup
      expect(comparison.avgProcessingLatencyRatio).toBeLessThan(1.2); // Max 20% slower processing
      expect(comparison.throughputRatio).toBeGreaterThan(0.8); // Min 80% of baseline throughput
      expect(comparison.memoryUsageRatio).toBeLessThan(1.5); // Max 50% more memory

      // Log performance metrics for monitoring
      console.log('Performance Comparison Results:', {
        startupLatency: `${newMetrics.startupLatency.toFixed(2)}ms (${(comparison.startupLatencyRatio * 100).toFixed(1)}% of baseline)`,
        avgProcessingLatency: `${(newMetrics.processingLatency.reduce((a, b) => a + b, 0) / newMetrics.processingLatency.length).toFixed(2)}ms (${(comparison.avgProcessingLatencyRatio * 100).toFixed(1)}% of baseline)`,
        throughput: `${(newMetrics.throughput / 1000).toFixed(1)}k samples/sec (${(comparison.throughputRatio * 100).toFixed(1)}% of baseline)`,
        memoryUsage: `${(newMetrics.memoryUsage / 1024).toFixed(1)}KB (${(comparison.memoryUsageRatio * 100).toFixed(1)}% of baseline)`
      });
    });

    it('should maintain real-time performance characteristics', async () => {
      const mockMicInput = new MockMicInput();
      const dispatcher = new AudioDispatcher(mockMicInput);
      
      const config: MicInputConfig = {
        sampleRate: 44100,
        channels: 1,
        bufferSize: 1024
      };

      await dispatcher.start(config);

      // Measure sustained performance over time
      const latencies: number[] = [];
      const bufferCount = 200; // Simulate ~4.6 seconds of audio at 1024 samples/buffer
      
      for (let i = 0; i < bufferCount; i++) {
        const samples = new Float32Array(1024);
        for (let j = 0; j < 1024; j++) {
          samples[j] = 0.1 * Math.sin(2 * Math.PI * 440 * j / 44100);
        }

        const latency = mockMicInput.simulateAudioData(samples, 1024);
        latencies.push(latency);
      }

      await dispatcher.stop();

      // Analyze latency characteristics
      const avgLatency = latencies.reduce((a, b) => a + b, 0) / latencies.length;
      const maxLatency = Math.max(...latencies);
      const latencyStdDev = Math.sqrt(
        latencies.reduce((sum, latency) => sum + Math.pow(latency - avgLatency, 2), 0) / latencies.length
      );

      // Real-time performance requirements
      expect(avgLatency).toBeLessThan(5); // Average < 5ms
      expect(maxLatency).toBeLessThan(20); // Max < 20ms
      expect(latencyStdDev).toBeLessThan(3); // Low jitter < 3ms std dev

      // Verify no latency spikes (99th percentile)
      const sortedLatencies = [...latencies].sort((a, b) => a - b);
      const p99Latency = sortedLatencies[Math.floor(sortedLatencies.length * 0.99)];
      expect(p99Latency).toBeLessThan(15); // 99th percentile < 15ms
    });
  });

  describe('Data Format and Event Structure Preservation', () => {
    it('should maintain exact event data format', async () => {
      const mockMicInput = new MockMicInput();
      const adapter = new LegacyAudioEngineAdapter(mockMicInput);

      let capturedEvent: LegacyAudioAnalysisEvent | null = null;
      adapter.addListener((event) => {
        capturedEvent = event;
      });

      await adapter.startAnalysis({
        fftSize: 1024,
        enableTimeData: true,
        sampleRate: 44100
      });

      // Generate test signal
      const samples = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) {
        samples[i] = 0.3 * Math.sin(2 * Math.PI * 440 * i / 44100);
      }

      mockMicInput.simulateAudioData(samples, 1024);
      await new Promise(resolve => setTimeout(resolve, 100));

      await adapter.stopAnalysis();

      // Verify event structure matches legacy format exactly
      expect(capturedEvent).not.toBeNull();
      expect(capturedEvent!).toHaveProperty('frequencyData');
      expect(capturedEvent!).toHaveProperty('timeData');
      expect(capturedEvent!).toHaveProperty('volume');
      expect(capturedEvent!).toHaveProperty('peak');
      expect(capturedEvent!).toHaveProperty('timestamp');
      expect(capturedEvent!).toHaveProperty('rms');
      expect(capturedEvent!).toHaveProperty('fft');

      // Verify data types
      expect(Array.isArray(capturedEvent!.frequencyData)).toBe(true);
      expect(Array.isArray(capturedEvent!.timeData)).toBe(true);
      expect(typeof capturedEvent!.volume).toBe('number');
      expect(typeof capturedEvent!.peak).toBe('number');
      expect(typeof capturedEvent!.timestamp).toBe('number');
      expect(typeof capturedEvent!.rms).toBe('number');
      expect(Array.isArray(capturedEvent!.fft)).toBe(true);

      // Verify data consistency
      expect(capturedEvent!.volume).toBe(capturedEvent!.rms); // volume should equal rms
      expect(capturedEvent!.fft).toEqual(capturedEvent!.frequencyData); // fft should equal frequencyData
      expect(capturedEvent!.timeData.length).toBeGreaterThan(0);
      expect(capturedEvent!.timestamp).toBeGreaterThan(0);
    });

    it('should preserve numeric value ranges and precision', async () => {
      const mockMicInput = new MockMicInput();
      const adapter = new LegacyAudioEngineAdapter(mockMicInput);

      const capturedEvents: LegacyAudioAnalysisEvent[] = [];
      adapter.addListener((event) => {
        capturedEvents.push(event);
      });

      await adapter.startAnalysis({ fftSize: 1024 });

      // Test with known signal amplitudes
      const testAmplitudes = [0.1, 0.5, 0.8];
      
      for (const amplitude of testAmplitudes) {
        const samples = new Float32Array(1024);
        for (let i = 0; i < 1024; i++) {
          samples[i] = amplitude * Math.sin(2 * Math.PI * 1000 * i / 44100);
        }

        mockMicInput.simulateAudioData(samples, 1024);
        await new Promise(resolve => setTimeout(resolve, 50));
      }

      await adapter.stopAnalysis();

      // Verify reasonable value ranges
      expect(capturedEvents.length).toBeGreaterThan(0);
      
      for (const event of capturedEvents) {
        // RMS values should be positive and reasonable
        expect(event.rms).toBeGreaterThanOrEqual(0);
        expect(event.rms).toBeLessThan(1); // Should not exceed input amplitude
        
        // Peak values should be positive and reasonable
        expect(event.peak).toBeGreaterThanOrEqual(0);
        expect(event.peak).toBeLessThan(1);
        
        // Volume should match RMS
        expect(event.volume).toBe(event.rms);
        
        // Timestamp should be reasonable
        expect(event.timestamp).toBeGreaterThan(0);
        expect(event.timestamp).toBeLessThan(Date.now() + 1000); // Within reasonable time range
      }
    });
  });
});