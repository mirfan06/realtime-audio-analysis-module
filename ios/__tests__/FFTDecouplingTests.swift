import XCTest
import AVFoundation
@testable import RealtimeAudioAnalyzer

class FFTDecouplingTests: XCTestCase {
    
    // MARK: - FFT Engine Independence Tests
    
    func testFFTEngineCanBeDisabled() {
        // Test that FFT engine can be disabled without affecting operation
        let fftEngine = RealtimeFFTEngine(fftSize: 1024, downsampleBins: -1)
        
        // Initially enabled
        XCTAssertTrue(fftEngine.isEnabled, "FFT engine should be enabled by default")
        
        // Disable FFT engine
        fftEngine.isEnabled = false
        
        let samples: [Float] = [0.1, 0.2, 0.3, 0.4, 0.5]
        let result = samples.withUnsafeBufferPointer { buffer in
            return fftEngine.processBuffer(buffer.baseAddress!, count: samples.count)
        }
        
        // Should return nil when disabled
        XCTAssertNil(result, "Disabled FFT engine should return nil")
    }
    
    func testFFTEngineCanBeReEnabled() {
        // Test that FFT engine can be re-enabled
        let fftEngine = RealtimeFFTEngine(fftSize: 1024, downsampleBins: -1)
        
        // Disable then re-enable
        fftEngine.isEnabled = false
        fftEngine.isEnabled = true
        
        let samples: [Float] = Array(repeating: 0.1, count: 1024) // Full buffer for FFT
        let result = samples.withUnsafeBufferPointer { buffer in
            return fftEngine.processBuffer(buffer.baseAddress!, count: samples.count)
        }
        
        // Should return data when re-enabled
        XCTAssertNotNil(result, "Re-enabled FFT engine should return data")
        XCTAssertGreaterThan(result?.magnitudes.count ?? 0, 0, "FFT result should have magnitudes")
    }
    
    // MARK: - Integration Tests for FFT Decoupling
    
    func testFFTDecouplingIntegration() {
        // Test that FFT and MicProcessor can operate completely independently
        let micProcessor = RealtimeMicProcessor()
        let fftEngine = RealtimeFFTEngine(fftSize: 1024, downsampleBins: -1)
        let router = RealtimeAudioBufferRouter()
        
        var levelDataReceived: LevelData?
        var fftDataReceived: FFTData?
        
        // Create adapters
        let micAdapter = MicProcessorAdapter(micProcessor: micProcessor) { levelData in
            levelDataReceived = levelData
        }
        
        let fftAdapter = FFTProcessorAdapter(fftEngine: fftEngine) { fftData in
            fftDataReceived = fftData
        }
        
        // Test with FFT enabled
        fftEngine.isEnabled = true
        let samples = generateSineWave(frequency: 1000.0, sampleRate: 48000.0, duration: 0.1, amplitude: 0.5)
        let timestamp = Date().timeIntervalSince1970
        
        samples.withUnsafeBufferPointer { buffer in
            router.routeSamples(buffer.baseAddress!, count: samples.count, timestamp: timestamp, to: [micAdapter, fftAdapter])
        }
        
        // Both should work
        XCTAssertNotNil(levelDataReceived, "MicProcessor should work with FFT enabled")
        XCTAssertGreaterThan(levelDataReceived?.rms ?? 0, 0, "MicProcessor should calculate RMS")
        
        // Reset for next test
        levelDataReceived = nil
        fftDataReceived = nil
        
        // Test with FFT disabled
        fftEngine.isEnabled = false
        
        samples.withUnsafeBufferPointer { buffer in
            router.routeSamples(buffer.baseAddress!, count: samples.count, timestamp: timestamp, to: [micAdapter, fftAdapter])
        }
        
        // MicProcessor should still work, FFT should not
        XCTAssertNotNil(levelDataReceived, "MicProcessor should work with FFT disabled")
        XCTAssertGreaterThan(levelDataReceived?.rms ?? 0, 0, "MicProcessor should still calculate RMS")
        XCTAssertNil(fftDataReceived, "FFT should not produce data when disabled")
    }
    
    func testIndependentOperationWithoutFFT() {
        // Test that the system works completely without FFT components
        let micProcessor = RealtimeMicProcessor()
        let router = RealtimeAudioBufferRouter()
        
        var levelDataReceived: LevelData?
        
        let micAdapter = MicProcessorAdapter(micProcessor: micProcessor) { levelData in
            levelDataReceived = levelData
        }
        
        // Process audio with only MicProcessor (no FFT at all)
        let samples = generateSineWave(frequency: 440.0, sampleRate: 48000.0, duration: 0.05, amplitude: 0.3)
        let timestamp = Date().timeIntervalSince1970
        
        samples.withUnsafeBufferPointer { buffer in
            router.routeSamples(buffer.baseAddress!, count: samples.count, timestamp: timestamp, to: [micAdapter])
        }
        
        // Should work perfectly without FFT
        XCTAssertNotNil(levelDataReceived, "MicProcessor should work without any FFT components")
        XCTAssertGreaterThan(levelDataReceived?.rms ?? 0, 0, "Should calculate RMS without FFT")
        XCTAssertGreaterThan(levelDataReceived?.peak ?? 0, 0, "Should calculate peak without FFT")
        
        // Verify values are reasonable for the test signal
        XCTAssertLessThan(levelDataReceived?.rms ?? 1, 0.5, "RMS should be reasonable for test signal")
        XCTAssertLessThan(levelDataReceived?.peak ?? 1, 0.5, "Peak should be reasonable for test signal")
    }

    func testMicProcessorWorksIndependentlyOfFFT() {
        // Test that MicProcessor works without any FFT dependencies
        let micProcessor = RealtimeMicProcessor()
        
        let samples: [Float] = [0.1, 0.2, 0.3, 0.4, 0.5]
        let result = samples.withUnsafeBufferPointer { buffer in
            return micProcessor.processBuffer(buffer.baseAddress!, count: samples.count)
        }
        
        // Should always work regardless of FFT state
        XCTAssertGreaterThan(result.rms, 0, "MicProcessor should calculate RMS")
        XCTAssertGreaterThan(result.peak, 0, "MicProcessor should calculate peak")
        XCTAssertGreaterThan(result.timestamp, 0, "MicProcessor should provide timestamp")
    }
    
    func testAudioBufferRouterWorksWithoutFFT() {
        // Test that audio routing works when FFT processor is not included
        let router = RealtimeAudioBufferRouter()
        let micProcessor = RealtimeMicProcessor()
        var receivedLevelData: LevelData?
        
        let micAdapter = MicProcessorAdapter(micProcessor: micProcessor) { levelData in
            receivedLevelData = levelData
        }
        
        let samples: [Float] = [0.1, 0.2, 0.3, 0.4, 0.5]
        let timestamp = Date().timeIntervalSince1970
        
        // Route only to mic processor (no FFT processor)
        samples.withUnsafeBufferPointer { buffer in
            router.routeSamples(buffer.baseAddress!, count: samples.count, timestamp: timestamp, to: [micAdapter])
        }
        
        // Should work fine without FFT
        XCTAssertNotNil(receivedLevelData, "Level data should be received without FFT")
        XCTAssertGreaterThan(receivedLevelData?.rms ?? 0, 0, "RMS should be calculated")
        XCTAssertGreaterThan(receivedLevelData?.peak ?? 0, 0, "Peak should be calculated")
    }
    
    func testAudioBufferRouterWorksWithBothProcessors() {
        // Test that audio routing works with both mic and FFT processors
        let router = RealtimeAudioBufferRouter()
        let micProcessor = RealtimeMicProcessor()
        let fftEngine = RealtimeFFTEngine(fftSize: 1024, downsampleBins: -1)
        
        var receivedLevelData: LevelData?
        var receivedFFTData: FFTData?
        
        let micAdapter = MicProcessorAdapter(micProcessor: micProcessor) { levelData in
            receivedLevelData = levelData
        }
        
        let fftAdapter = FFTProcessorAdapter(fftEngine: fftEngine) { fftData in
            receivedFFTData = fftData
        }
        
        let samples: [Float] = Array(repeating: 0.1, count: 1024) // Full buffer for FFT
        let timestamp = Date().timeIntervalSince1970
        
        // Route to both processors
        samples.withUnsafeBufferPointer { buffer in
            router.routeSamples(buffer.baseAddress!, count: samples.count, timestamp: timestamp, to: [micAdapter, fftAdapter])
        }
        
        // Both should work independently
        XCTAssertNotNil(receivedLevelData, "Level data should be received")
        XCTAssertNotNil(receivedFFTData, "FFT data should be received")
        XCTAssertGreaterThan(receivedLevelData?.rms ?? 0, 0, "RMS should be calculated")
        XCTAssertGreaterThan(receivedFFTData?.magnitudes.count ?? 0, 0, "FFT should have magnitudes")
    }
    
    func testFFTEngineConfigurationIndependence() {
        // Test that FFT engine configuration doesn't affect mic processing
        let micProcessor = RealtimeMicProcessor()
        let fftEngine = RealtimeFFTEngine(fftSize: 512, downsampleBins: 128)
        
        // Configure FFT engine with different settings
        fftEngine.configure(fftSize: 2048, downsampleBins: 256)
        
        let samples: [Float] = [0.1, 0.2, 0.3, 0.4, 0.5]
        
        // Mic processor should work the same regardless of FFT configuration
        let result1 = samples.withUnsafeBufferPointer { buffer in
            return micProcessor.processBuffer(buffer.baseAddress!, count: samples.count)
        }
        
        // Change FFT configuration again
        fftEngine.configure(fftSize: 4096, downsampleBins: 512)
        
        let result2 = samples.withUnsafeBufferPointer { buffer in
            return micProcessor.processBuffer(buffer.baseAddress!, count: samples.count)
        }
        
        // Mic processor results should be consistent
        XCTAssertEqual(result1.rms, result2.rms, accuracy: 0.001, "Mic processor RMS should be consistent")
        XCTAssertEqual(result1.peak, result2.peak, accuracy: 0.001, "Mic processor peak should be consistent")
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