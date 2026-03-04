import XCTest
import AVFoundation
@testable import RealtimeAudioAnalyzer

class FFTIntegrationValidationTests: XCTestCase {
    
    // MARK: - Integration Tests for FFT Functionality Preservation
    
    func testFFTIntegrationWithAudioBufferRouter() {
        // Test that FFT works correctly when integrated with AudioBufferRouter
        let router = RealtimeAudioBufferRouter()
        let fftEngine = RealtimeFFTEngine(fftSize: 1024, downsampleBins: -1)
        fftEngine.isEnabled = true
        
        var receivedFFTData: FFTData?
        
        let fftAdapter = FFTProcessorAdapter(fftEngine: fftEngine) { fftData in
            receivedFFTData = fftData
        }
        
        // Generate test signal
        let samples = generateSineWave(frequency: 1000.0, sampleRate: 48000.0, duration: 0.1, amplitude: 0.5)
        let timestamp = Date().timeIntervalSince1970
        
        // Route through buffer router
        samples.withUnsafeBufferPointer { buffer in
            router.routeSamples(buffer.baseAddress!, count: samples.count, timestamp: timestamp, to: [fftAdapter])
        }
        
        // Verify FFT data was received and processed
        XCTAssertNotNil(receivedFFTData, "FFT data should be received through router integration")
        XCTAssertGreaterThan(receivedFFTData?.magnitudes.count ?? 0, 0, "FFT should return magnitude data")
        XCTAssertGreaterThan(receivedFFTData?.timestamp ?? 0, 0, "FFT should have valid timestamp")
    }
    
    func testFFTIntegrationWithMicProcessor() {
        // Test that FFT and MicProcessor work independently when both are active
        let router = RealtimeAudioBufferRouter()
        let micProcessor = RealtimeMicProcessor()
        let fftEngine = RealtimeFFTEngine(fftSize: 1024, downsampleBins: -1)
        fftEngine.isEnabled = true
        
        var receivedLevelData: LevelData?
        var receivedFFTData: FFTData?
        
        let micAdapter = MicProcessorAdapter(micProcessor: micProcessor) { levelData in
            receivedLevelData = levelData
        }
        
        let fftAdapter = FFTProcessorAdapter(fftEngine: fftEngine) { fftData in
            receivedFFTData = fftData
        }
        
        // Generate test signal
        let samples = generateSineWave(frequency: 1000.0, sampleRate: 48000.0, duration: 0.1, amplitude: 0.5)
        let timestamp = Date().timeIntervalSince1970
        
        // Route to both processors
        samples.withUnsafeBufferPointer { buffer in
            router.routeSamples(buffer.baseAddress!, count: samples.count, timestamp: timestamp, to: [micAdapter, fftAdapter])
        }
        
        // Verify both processors received and processed data independently
        XCTAssertNotNil(receivedLevelData, "Level data should be received")
        XCTAssertNotNil(receivedFFTData, "FFT data should be received")
        
        XCTAssertGreaterThan(receivedLevelData?.rms ?? 0, 0, "MicProcessor should calculate RMS")
        XCTAssertGreaterThan(receivedLevelData?.peak ?? 0, 0, "MicProcessor should calculate peak")
        XCTAssertGreaterThan(receivedFFTData?.magnitudes.count ?? 0, 0, "FFT should return magnitude data")
        
        // Verify independence - FFT data should not affect level data
        let expectedRms = calculateExpectedRMS(samples)
        let expectedPeak = calculateExpectedPeak(samples)
        
        XCTAssertEqual(receivedLevelData?.rms ?? 0, expectedRms, accuracy: 0.01, "RMS should be independent of FFT")
        XCTAssertEqual(receivedLevelData?.peak ?? 0, expectedPeak, accuracy: 0.01, "Peak should be independent of FFT")
    }
    
    func testFFTFunctionalityWithOriginalImplementationComparison() {
        // Test that FFT functionality matches expected behavior from original implementation
        let fftEngine = RealtimeFFTEngine(fftSize: 1024, downsampleBins: -1)
        fftEngine.isEnabled = true
        
        // Test with multiple known frequencies
        let testCases = [
            (frequency: 440.0, expectedBin: 9),   // A4 note
            (frequency: 1000.0, expectedBin: 21), // 1kHz
            (frequency: 2000.0, expectedBin: 43), // 2kHz
            (frequency: 4000.0, expectedBin: 85)  // 4kHz
        ]
        
        for testCase in testCases {
            let samples = generateSineWave(frequency: Float(testCase.frequency), sampleRate: 48000.0, duration: 0.1, amplitude: 0.7)
            
            let result = samples.withUnsafeBufferPointer { buffer in
                return fftEngine.processBuffer(buffer.baseAddress!, count: samples.count)
            }
            
            XCTAssertNotNil(result, "FFT should process \(testCase.frequency)Hz")
            
            if let magnitudes = result?.magnitudes {
                // Verify magnitude array size matches expected FFT output
                XCTAssertEqual(magnitudes.count, 512, "FFT should return 512 bins for 1024 FFT size")
                
                // Find peak and verify it's in the expected range
                var peakBin = 0
                var peakMagnitude: Float = 0
                for (index, magnitude) in magnitudes.enumerated() {
                    if magnitude > peakMagnitude {
                        peakMagnitude = magnitude
                        peakBin = index
                    }
                }
                
                // Allow reasonable tolerance for frequency detection
                let tolerance = 3
                XCTAssertTrue(abs(peakBin - testCase.expectedBin) <= tolerance,
                             "Frequency \(testCase.frequency)Hz should peak near bin \(testCase.expectedBin), got \(peakBin)")
                
                // Verify magnitude is significant
                XCTAssertGreaterThan(peakMagnitude, 0.1, "Peak magnitude should be significant for \(testCase.frequency)Hz")
                
                // Verify magnitude normalization (should be reasonable values, not extreme)
                XCTAssertLessThan(peakMagnitude, 10.0, "Peak magnitude should be reasonably normalized")
            }
        }
    }
    
    func testFFTPerformanceInRealTimeContext() {
        // Test FFT performance characteristics in a real-time audio processing context
        let fftEngine = RealtimeFFTEngine(fftSize: 1024, downsampleBins: -1)
        fftEngine.isEnabled = true
        
        // Simulate real-time audio buffer processing
        let bufferSize = 1024
        let sampleRate: Float = 48000.0
        let bufferDurationMs = Double(bufferSize) / Double(sampleRate) * 1000.0 // ~21.3ms
        
        // Generate continuous audio data
        let samples = generateSineWave(frequency: 1000.0, sampleRate: sampleRate, duration: 0.5, amplitude: 0.5)
        
        // Process in buffer-sized chunks like real audio callback
        let numBuffers = samples.count / bufferSize
        var processingTimes: [Double] = []
        
        for i in 0..<numBuffers {
            let startIndex = i * bufferSize
            let endIndex = min(startIndex + bufferSize, samples.count)
            let bufferSamples = Array(samples[startIndex..<endIndex])
            
            let startTime = CFAbsoluteTimeGetCurrent()
            
            let result = bufferSamples.withUnsafeBufferPointer { buffer in
                return fftEngine.processBuffer(buffer.baseAddress!, count: bufferSamples.count)
            }
            
            let endTime = CFAbsoluteTimeGetCurrent()
            let processingTime = (endTime - startTime) * 1000.0 // Convert to milliseconds
            
            if result != nil {
                processingTimes.append(processingTime)
            }
        }
        
        // Analyze performance characteristics
        if !processingTimes.isEmpty {
            let averageTime = processingTimes.reduce(0, +) / Double(processingTimes.count)
            let maxTime = processingTimes.max() ?? 0
            
            // FFT should complete well within buffer time for real-time safety
            let maxAllowedTime = bufferDurationMs * 0.3 // Should use less than 30% of buffer time
            
            XCTAssertLessThan(averageTime, maxAllowedTime,
                             "Average FFT processing time (\(averageTime)ms) should be less than \(maxAllowedTime)ms")
            XCTAssertLessThan(maxTime, bufferDurationMs * 0.5,
                             "Maximum FFT processing time (\(maxTime)ms) should be less than 50% of buffer time")
            
            print("FFT Performance Analysis:")
            print("  Buffer duration: \(bufferDurationMs)ms")
            print("  Average processing time: \(averageTime)ms")
            print("  Maximum processing time: \(maxTime)ms")
            print("  CPU usage: \(averageTime / bufferDurationMs * 100.0)%")
        }
    }
    
    func testFFTDataConsistencyAcrossMultipleProcessingCycles() {
        // Test that FFT produces consistent results across multiple processing cycles
        let fftEngine = RealtimeFFTEngine(fftSize: 1024, downsampleBins: -1)
        fftEngine.isEnabled = true
        
        // Generate identical test signal
        let samples = generateSineWave(frequency: 1000.0, sampleRate: 48000.0, duration: 0.1, amplitude: 0.5)
        
        // Process the same signal multiple times
        var results: [FFTData] = []
        for _ in 0..<10 {
            let result = samples.withUnsafeBufferPointer { buffer in
                return fftEngine.processBuffer(buffer.baseAddress!, count: samples.count)
            }
            
            if let fftData = result {
                results.append(fftData)
            }
        }
        
        XCTAssertGreaterThan(results.count, 0, "Should get FFT results from processing")
        
        if results.count > 1 {
            let firstResult = results[0]
            
            // Verify all results have the same structure
            for (index, result) in results.enumerated() {
                XCTAssertEqual(result.magnitudes.count, firstResult.magnitudes.count,
                              "Result \(index) should have same magnitude count as first result")
                
                // Verify magnitude values are consistent (allowing for small numerical differences)
                for (binIndex, magnitude) in result.magnitudes.enumerated() {
                    let expectedMagnitude = firstResult.magnitudes[binIndex]
                    XCTAssertEqual(magnitude, expectedMagnitude, accuracy: 0.001,
                                  "Result \(index) bin \(binIndex) should match first result")
                }
            }
        }
    }
    
    func testFFTWithVariousSignalTypes() {
        // Test FFT with different types of audio signals to ensure robustness
        let fftEngine = RealtimeFFTEngine(fftSize: 1024, downsampleBins: -1)
        fftEngine.isEnabled = true
        
        // Test cases: different signal types
        let testSignals = [
            ("Pure Sine Wave", generateSineWave(frequency: 1000.0, sampleRate: 48000.0, duration: 0.1, amplitude: 0.5)),
            ("Low Frequency", generateSineWave(frequency: 100.0, sampleRate: 48000.0, duration: 0.1, amplitude: 0.5)),
            ("High Frequency", generateSineWave(frequency: 8000.0, sampleRate: 48000.0, duration: 0.1, amplitude: 0.5)),
            ("Silence", Array(repeating: Float(0.0), count: 4800)),
            ("White Noise", generateWhiteNoise(sampleCount: 4800, amplitude: 0.1)),
            ("Impulse", generateImpulse(sampleCount: 4800, amplitude: 0.8))
        ]
        
        for (signalName, samples) in testSignals {
            let result = samples.withUnsafeBufferPointer { buffer in
                return fftEngine.processBuffer(buffer.baseAddress!, count: samples.count)
            }
            
            XCTAssertNotNil(result, "FFT should process \(signalName)")
            
            if let magnitudes = result?.magnitudes {
                XCTAssertEqual(magnitudes.count, 512, "FFT should return 512 bins for \(signalName)")
                
                // Verify no NaN or infinite values
                for (index, magnitude) in magnitudes.enumerated() {
                    XCTAssertFalse(magnitude.isNaN, "\(signalName) bin \(index) should not be NaN")
                    XCTAssertFalse(magnitude.isInfinite, "\(signalName) bin \(index) should not be infinite")
                    XCTAssertGreaterThanOrEqual(magnitude, 0, "\(signalName) bin \(index) should be non-negative")
                }
                
                // Signal-specific validations
                switch signalName {
                case "Silence":
                    let maxMagnitude = magnitudes.max() ?? 0
                    XCTAssertLessThan(maxMagnitude, 0.01, "Silence should have very low FFT magnitudes")
                    
                case "Pure Sine Wave", "Low Frequency", "High Frequency":
                    let maxMagnitude = magnitudes.max() ?? 0
                    XCTAssertGreaterThan(maxMagnitude, 0.1, "\(signalName) should have significant peak magnitude")
                    
                default:
                    // For noise and impulse, just verify reasonable magnitude range
                    let maxMagnitude = magnitudes.max() ?? 0
                    XCTAssertLessThan(maxMagnitude, 100.0, "\(signalName) should have reasonable magnitude range")
                }
            }
        }
    }
    
    // MARK: - Helper Methods
    
    private func generateSineWave(frequency: Float, sampleRate: Float, duration: Float, amplitude: Float) -> [Float] {
        let sampleCount = Int(sampleRate * duration)
        var samples = [Float](repeating: 0, count: sampleCount)
        
        let angularFrequency = 2.0 * Float.pi * frequency / sampleRate
        
        for i in 0..<sampleCount {
            samples[i] = amplitude * sin(angularFrequency * Float(i))
        }
        
        return samples
    }
    
    private func generateWhiteNoise(sampleCount: Int, amplitude: Float) -> [Float] {
        var samples = [Float](repeating: 0, count: sampleCount)
        
        for i in 0..<sampleCount {
            samples[i] = amplitude * (Float.random(in: -1.0...1.0))
        }
        
        return samples
    }
    
    private func generateImpulse(sampleCount: Int, amplitude: Float) -> [Float] {
        var samples = [Float](repeating: 0, count: sampleCount)
        
        // Place impulse at the beginning
        if sampleCount > 0 {
            samples[0] = amplitude
        }
        
        return samples
    }
    
    private func calculateExpectedRMS(_ samples: [Float]) -> Float {
        let sumOfSquares = samples.reduce(0) { $0 + $1 * $1 }
        return sqrt(sumOfSquares / Float(samples.count))
    }
    
    private func calculateExpectedPeak(_ samples: [Float]) -> Float {
        return samples.map { abs($0) }.max() ?? 0
    }
}