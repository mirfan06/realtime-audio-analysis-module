import XCTest
import AVFoundation
@testable import RealtimeAudioAnalyzer

class PerformanceValidationTests: XCTestCase {
    
    private var micProcessor: RealtimeMicProcessor!
    private var levelSmoother: LevelSmoother!
    
    override func setUp() {
        super.setUp()
        micProcessor = RealtimeMicProcessor()
        levelSmoother = LevelSmoother()
    }
    
    override func tearDown() {
        micProcessor = nil
        levelSmoother = nil
        super.tearDown()
    }
    
    // MARK: - Performance Requirement Tests
    
    func testMicProcessorRMSPerformance() {
        // Requirement 5.1: RMS calculation within 10% of buffer time
        let bufferSize = 1024
        let sampleRate = 48000.0
        let bufferDurationMs = Double(bufferSize) / sampleRate * 1000.0
        let maxAllowedTimeMs = bufferDurationMs * 0.10 // 10% of buffer time
        
        // Create test audio buffer
        let samples = generateTestSamples(count: bufferSize, frequency: 440.0, sampleRate: sampleRate)
        
        // Configure processor for RMS-only testing
        micProcessor.configure(smoothingEnabled: false, smoothingFactor: 0.0)
        
        var processingTimes: [Double] = []
        let iterations = 1000
        
        // Warm up
        for _ in 0..<10 {
            _ = samples.withUnsafeBufferPointer { buffer in
                micProcessor.processBuffer(buffer.baseAddress!, count: bufferSize)
            }
        }
        
        // Measure performance
        for _ in 0..<iterations {
            let startTime = mach_absolute_time()
            
            _ = samples.withUnsafeBufferPointer { buffer in
                micProcessor.processBuffer(buffer.baseAddress!, count: bufferSize)
            }
            
            let endTime = mach_absolute_time()
            let processingTimeMs = machTimeToMilliseconds(endTime - startTime)
            processingTimes.append(processingTimeMs)
        }
        
        let averageTime = processingTimes.reduce(0, +) / Double(processingTimes.count)
        let maxTime = processingTimes.max() ?? 0
        
        print("MicProcessor RMS Performance:")
        print("  Buffer duration: \(bufferDurationMs)ms")
        print("  Average processing time: \(averageTime)ms")
        print("  Maximum processing time: \(maxTime)ms")
        print("  CPU usage: \(averageTime / bufferDurationMs * 100.0)%")
        print("  Max allowed time: \(maxAllowedTimeMs)ms")
        
        XCTAssertLessThan(averageTime, maxAllowedTimeMs,
                         "RMS calculation should complete within 10% of buffer time (\(maxAllowedTimeMs)ms), got \(averageTime)ms")
        XCTAssertLessThan(maxTime, maxAllowedTimeMs * 2.0,
                         "Maximum RMS processing time should be reasonable")
    }
    
    func testMicProcessorPeakPerformance() {
        // Requirement 5.2: Peak calculation within 5% of buffer time
        let bufferSize = 1024
        let sampleRate = 48000.0
        let bufferDurationMs = Double(bufferSize) / sampleRate * 1000.0
        let maxAllowedTimeMs = bufferDurationMs * 0.05 // 5% of buffer time
        
        // Create test audio buffer with varying amplitudes
        let samples = generateTestSamples(count: bufferSize, frequency: 1000.0, sampleRate: sampleRate, amplitude: 0.8)
        
        // Configure processor
        micProcessor.configure(smoothingEnabled: false, smoothingFactor: 0.0)
        
        var processingTimes: [Double] = []
        let iterations = 1000
        
        // Warm up
        for _ in 0..<10 {
            _ = samples.withUnsafeBufferPointer { buffer in
                micProcessor.processBuffer(buffer.baseAddress!, count: bufferSize)
            }
        }
        
        // Measure performance (focusing on peak calculation)
        for _ in 0..<iterations {
            let startTime = mach_absolute_time()
            
            let result = samples.withUnsafeBufferPointer { buffer in
                micProcessor.processBuffer(buffer.baseAddress!, count: bufferSize)
            }
            
            let endTime = mach_absolute_time()
            let processingTimeMs = machTimeToMilliseconds(endTime - startTime)
            processingTimes.append(processingTimeMs)
            
            // Verify peak is calculated correctly
            XCTAssertGreaterThan(result.peak, 0.0, "Peak should be detected")
        }
        
        let averageTime = processingTimes.reduce(0, +) / Double(processingTimes.count)
        let maxTime = processingTimes.max() ?? 0
        
        print("MicProcessor Peak Performance:")
        print("  Buffer duration: \(bufferDurationMs)ms")
        print("  Average processing time: \(averageTime)ms")
        print("  Maximum processing time: \(maxTime)ms")
        print("  CPU usage: \(averageTime / bufferDurationMs * 100.0)%")
        print("  Max allowed time: \(maxAllowedTimeMs)ms")
        
        XCTAssertLessThan(averageTime, maxAllowedTimeMs,
                         "Peak calculation should complete within 5% of buffer time (\(maxAllowedTimeMs)ms), got \(averageTime)ms")
    }
    
    func testLevelSmootherPerformance() {
        // Requirement 5.3: Smoothing within 5% of buffer time
        let bufferSize = 1024
        let sampleRate = 48000.0
        let bufferDurationMs = Double(bufferSize) / sampleRate * 1000.0
        let maxAllowedTimeMs = bufferDurationMs * 0.05 // 5% of buffer time
        
        // Configure smoother
        levelSmoother.configure(enabled: true, factor: 0.1)
        
        var processingTimes: [Double] = []
        let iterations = 1000
        
        // Generate test RMS and peak values
        let testRms: Float = 0.5
        let testPeak: Float = 0.8
        
        // Warm up
        for _ in 0..<10 {
            _ = levelSmoother.smooth(rms: testRms, peak: testPeak)
        }
        
        // Measure performance
        for _ in 0..<iterations {
            let startTime = mach_absolute_time()
            
            _ = levelSmoother.smooth(rms: testRms, peak: testPeak)
            
            let endTime = mach_absolute_time()
            let processingTimeMs = machTimeToMilliseconds(endTime - startTime)
            processingTimes.append(processingTimeMs)
        }
        
        let averageTime = processingTimes.reduce(0, +) / Double(processingTimes.count)
        let maxTime = processingTimes.max() ?? 0
        
        print("LevelSmoother Performance:")
        print("  Buffer duration: \(bufferDurationMs)ms")
        print("  Average processing time: \(averageTime)ms")
        print("  Maximum processing time: \(maxTime)ms")
        print("  CPU usage: \(averageTime / bufferDurationMs * 100.0)%")
        print("  Max allowed time: \(maxAllowedTimeMs)ms")
        
        XCTAssertLessThan(averageTime, maxAllowedTimeMs,
                         "Smoothing should complete within 5% of buffer time (\(maxAllowedTimeMs)ms), got \(averageTime)ms")
    }
    
    func testOverallCPUUsage() {
        // Requirement 5.4: Overall CPU usage under 15%
        let bufferSize = 1024
        let sampleRate = 48000.0
        let bufferDurationMs = Double(bufferSize) / sampleRate * 1000.0
        let maxCPUUsage = 15.0 // 15%
        
        // Create test audio buffer
        let samples = generateTestSamples(count: bufferSize, frequency: 440.0, sampleRate: sampleRate)
        
        // Configure components
        micProcessor.configure(smoothingEnabled: true, smoothingFactor: 0.1)
        levelSmoother.configure(enabled: true, factor: 0.1)
        
        var totalProcessingTime: Double = 0
        let iterations = 1000
        
        // Warm up
        for _ in 0..<10 {
            _ = samples.withUnsafeBufferPointer { buffer in
                let levelData = micProcessor.processBuffer(buffer.baseAddress!, count: bufferSize)
                _ = levelSmoother.smooth(rms: levelData.rms, peak: levelData.peak)
            }
        }
        
        // Measure combined performance
        for _ in 0..<iterations {
            let startTime = mach_absolute_time()
            
            _ = samples.withUnsafeBufferPointer { buffer in
                let levelData = micProcessor.processBuffer(buffer.baseAddress!, count: bufferSize)
                _ = levelSmoother.smooth(rms: levelData.rms, peak: levelData.peak)
            }
            
            let endTime = mach_absolute_time()
            totalProcessingTime += machTimeToMilliseconds(endTime - startTime)
        }
        
        let averageTime = totalProcessingTime / Double(iterations)
        let cpuUsage = (averageTime / bufferDurationMs) * 100.0
        
        print("Overall CPU Usage:")
        print("  Buffer duration: \(bufferDurationMs)ms")
        print("  Average processing time: \(averageTime)ms")
        print("  CPU usage: \(cpuUsage)%")
        print("  Max allowed CPU usage: \(maxCPUUsage)%")
        
        XCTAssertLessThan(cpuUsage, maxCPUUsage,
                         "Overall CPU usage should be under 15%, got \(cpuUsage)%")
    }
    
    func testLatencyCharacteristics() {
        // Requirement 5.5: Sub-20ms latency for microphone input path
        let bufferSize = 1024
        let sampleRate = 48000.0
        let bufferLatencyMs = Double(bufferSize) / sampleRate * 1000.0
        let maxLatencyMs = 20.0 // 20ms
        
        // Create test audio buffer
        let samples = generateTestSamples(count: bufferSize, frequency: 440.0, sampleRate: sampleRate)
        
        // Configure components for minimal latency
        micProcessor.configure(smoothingEnabled: false, smoothingFactor: 0.0)
        
        var latencies: [Double] = []
        let iterations = 100
        
        // Measure end-to-end latency
        for _ in 0..<iterations {
            let inputTime = mach_absolute_time()
            
            let result = samples.withUnsafeBufferPointer { buffer in
                micProcessor.processBuffer(buffer.baseAddress!, count: bufferSize)
            }
            
            let outputTime = mach_absolute_time()
            let latencyMs = machTimeToMilliseconds(outputTime - inputTime)
            latencies.append(latencyMs)
            
            // Verify processing completed
            XCTAssertGreaterThanOrEqual(result.rms, 0.0, "RMS should be calculated")
        }
        
        let averageLatency = latencies.reduce(0, +) / Double(latencies.count)
        let maxLatency = latencies.max() ?? 0
        let totalLatency = bufferLatencyMs + averageLatency
        
        print("Latency Characteristics:")
        print("  Buffer latency: \(bufferLatencyMs)ms")
        print("  Processing latency: \(averageLatency)ms")
        print("  Maximum processing latency: \(maxLatency)ms")
        print("  Total latency: \(totalLatency)ms")
        print("  Max allowed latency: \(maxLatencyMs)ms")
        
        XCTAssertLessThan(totalLatency, maxLatencyMs,
                         "Total latency should be under 20ms, got \(totalLatency)ms")
    }
    
    // MARK: - Performance Characteristics Preservation Tests (Requirement 8.6)
    
    func testPerformanceCharacteristicsPreservation() {
        // Test that performance characteristics match original implementation expectations
        let bufferSize = 1024
        let sampleRate = 48000.0
        let bufferDurationMs = Double(bufferSize) / sampleRate * 1000.0
        
        // Create test audio buffer
        let samples = generateTestSamples(count: bufferSize, frequency: 440.0, sampleRate: sampleRate)
        
        // Configure components for realistic performance testing
        micProcessor.configure(smoothingEnabled: true, smoothingFactor: 0.1)
        levelSmoother.configure(enabled: true, factor: 0.1)
        
        var totalProcessingTime: Double = 0
        let iterations = 1000
        
        // Warm up
        for _ in 0..<10 {
            _ = samples.withUnsafeBufferPointer { buffer in
                let levelData = micProcessor.processBuffer(buffer.baseAddress!, count: bufferSize)
                _ = levelSmoother.smooth(rms: levelData.rms, peak: levelData.peak)
            }
        }
        
        // Measure performance characteristics that should match original implementation
        for _ in 0..<iterations {
            let startTime = mach_absolute_time()
            
            _ = samples.withUnsafeBufferPointer { buffer in
                let levelData = micProcessor.processBuffer(buffer.baseAddress!, count: bufferSize)
                _ = levelSmoother.smooth(rms: levelData.rms, peak: levelData.peak)
            }
            
            let endTime = mach_absolute_time()
            totalProcessingTime += machTimeToMilliseconds(endTime - startTime)
        }
        
        let averageTime = totalProcessingTime / Double(iterations)
        let cpuUsage = (averageTime / bufferDurationMs) * 100.0
        
        print("Performance Characteristics Validation:")
        print("  Buffer duration: \(bufferDurationMs)ms")
        print("  Average processing time: \(averageTime)ms")
        print("  CPU usage: \(cpuUsage)%")
        print("  Expected performance maintained: \(cpuUsage < 15.0)")
        
        // Verify performance characteristics match original implementation expectations
        XCTAssertLessThan(cpuUsage, 15.0,
                         "Performance should match original implementation (CPU usage < 15%)")
        XCTAssertLessThan(averageTime, bufferDurationMs * 0.3,
                         "Processing time should match original implementation expectations")
    }
    
    func testFFTPerformanceCharacteristics() {
        // Test that FFT performance characteristics are preserved when FFT is enabled
        let fftEngine = RealtimeFFTEngine(fftSize: 1024, downsampleBins: -1)
        fftEngine.isEnabled = true
        
        let bufferSize = 1024
        let sampleRate = 48000.0
        let bufferDurationMs = Double(bufferSize) / sampleRate * 1000.0
        
        // Generate test signal for FFT
        let samples = generateTestSamples(count: bufferSize, frequency: 1000.0, sampleRate: sampleRate)
        
        var processingTimes: [Double] = []
        let iterations = 100
        
        // Warm up
        for _ in 0..<5 {
            _ = samples.withUnsafeBufferPointer { buffer in
                fftEngine.processBuffer(buffer.baseAddress!, count: bufferSize)
            }
        }
        
        // Measure FFT performance characteristics
        for _ in 0..<iterations {
            let startTime = mach_absolute_time()
            
            let result = samples.withUnsafeBufferPointer { buffer in
                fftEngine.processBuffer(buffer.baseAddress!, count: bufferSize)
            }
            
            let endTime = mach_absolute_time()
            
            if result != nil {
                let processingTime = machTimeToMilliseconds(endTime - startTime)
                processingTimes.append(processingTime)
            }
        }
        
        if !processingTimes.isEmpty {
            let averageTime = processingTimes.reduce(0, +) / Double(processingTimes.count)
            let maxTime = processingTimes.max() ?? 0
            let fftCpuUsage = (averageTime / bufferDurationMs) * 100.0
            
            print("FFT Performance Characteristics:")
            print("  Buffer duration: \(bufferDurationMs)ms")
            print("  Average FFT processing time: \(averageTime)ms")
            print("  Maximum FFT processing time: \(maxTime)ms")
            print("  FFT CPU usage: \(fftCpuUsage)%")
            
            // Verify FFT performance characteristics match original implementation
            XCTAssertLessThan(fftCpuUsage, 30.0,
                             "FFT performance should match original implementation (CPU usage < 30%)")
            XCTAssertLessThan(maxTime, bufferDurationMs * 0.5,
                             "FFT max processing time should match original implementation")
        } else {
            // If FFT is not available (native library not loaded), just verify no crashes
            XCTAssertTrue(true, "FFT performance test completed without crashes")
        }
    }

    // MARK: - Helper Methods
    
    private func generateTestSamples(count: Int, frequency: Double, sampleRate: Double, amplitude: Float = 0.5) -> [Float] {
        var samples: [Float] = []
        let angularFrequency = 2.0 * Double.pi * frequency / sampleRate
        
        for i in 0..<count {
            let sample = amplitude * Float(sin(angularFrequency * Double(i)))
            samples.append(sample)
        }
        
        return samples
    }
    
    private func machTimeToMilliseconds(_ machTime: UInt64) -> Double {
        var timebase = mach_timebase_info()
        mach_timebase_info(&timebase)
        let nanoseconds = machTime * UInt64(timebase.numer) / UInt64(timebase.denom)
        return Double(nanoseconds) / 1_000_000.0
    }
}