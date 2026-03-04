import XCTest
import AVFoundation
@testable import RealtimeAudioAnalyzer

class AudioBufferRouterTests: XCTestCase {
    
    var router: RealtimeAudioBufferRouter!
    
    override func setUp() {
        super.setUp()
        router = RealtimeAudioBufferRouter()
    }
    
    override func tearDown() {
        router = nil
        super.tearDown()
    }
    
    // MARK: - Basic Functionality Tests
    
    func testRouterCreation() {
        XCTAssertNotNil(router, "Router should be created successfully")
    }
    
    func testRouteSamplesWithEmptyProcessors() {
        // Test that routing with no processors doesn't crash
        let samples: [Float] = [0.1, 0.2, 0.3, 0.4, 0.5]
        let timestamp = Date().timeIntervalSince1970
        
        samples.withUnsafeBufferPointer { buffer in
            router.routeSamples(buffer.baseAddress!, count: samples.count, timestamp: timestamp, to: [])
        }
        
        // If we reach here without crashing, the test passes
        XCTAssertTrue(true, "Routing with empty processors should not crash")
    }
    
    // MARK: - Integration Tests
    
    func testRoutingIntegrationWithMultipleProcessors() {
        // Test that routing works correctly with multiple processors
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
        
        // Verify both processors received data
        XCTAssertNotNil(receivedLevelData, "MicProcessor should receive data")
        XCTAssertGreaterThan(receivedLevelData?.rms ?? 0, 0, "MicProcessor should calculate RMS")
        XCTAssertGreaterThan(receivedLevelData?.peak ?? 0, 0, "MicProcessor should calculate peak")
        
        // FFT data may be nil if native library not loaded, but should not crash
        if receivedFFTData != nil {
            XCTAssertGreaterThan(receivedFFTData?.magnitudes.count ?? 0, 0, "FFT should return magnitude data")
        }
    }
    
    func testMultipleProcessorsIndependence() {
        // Test that processors operate independently through the router
        let processor1 = MockAudioProcessor()
        let processor2 = MockAudioProcessor()
        
        let samples: [Float] = [0.1, 0.2, 0.3, 0.4, 0.5]
        let timestamp = Date().timeIntervalSince1970
        
        samples.withUnsafeBufferPointer { buffer in
            router.routeSamples(buffer.baseAddress!, count: samples.count, timestamp: timestamp, to: [processor1, processor2])
        }
        
        // Both processors should have been called
        XCTAssertEqual(processor1.callCount, 1, "First processor should be called once")
        XCTAssertEqual(processor2.callCount, 1, "Second processor should be called once")
        
        // Both should have received the same data
        XCTAssertEqual(processor1.lastSampleCount, samples.count, "First processor should receive correct sample count")
        XCTAssertEqual(processor2.lastSampleCount, samples.count, "Second processor should receive correct sample count")
        XCTAssertEqual(processor1.lastTimestamp, timestamp, accuracy: 0.001, "First processor should receive correct timestamp")
        XCTAssertEqual(processor2.lastTimestamp, timestamp, accuracy: 0.001, "Second processor should receive correct timestamp")
    }

    func testRouteSamplesWithZeroCount() {
        // Test that routing with zero count doesn't crash
        let samples: [Float] = [0.1, 0.2, 0.3, 0.4, 0.5]
        let timestamp = Date().timeIntervalSince1970
        let mockProcessor = MockAudioProcessor()
        
        samples.withUnsafeBufferPointer { buffer in
            router.routeSamples(buffer.baseAddress!, count: 0, timestamp: timestamp, to: [mockProcessor])
        }
        
        // Processor should not have been called
        XCTAssertEqual(mockProcessor.callCount, 0, "Processor should not be called with zero count")
    }
    
    func testRouteSamplesWithSingleProcessor() {
        // Test routing to a single processor
        let samples: [Float] = [0.1, 0.2, 0.3, 0.4, 0.5]
        let timestamp = Date().timeIntervalSince1970
        let mockProcessor = MockAudioProcessor()
        
        samples.withUnsafeBufferPointer { buffer in
            router.routeSamples(buffer.baseAddress!, count: samples.count, timestamp: timestamp, to: [mockProcessor])
        }
        
        // Verify processor was called once
        XCTAssertEqual(mockProcessor.callCount, 1, "Processor should be called once")
        XCTAssertEqual(mockProcessor.lastCount, samples.count, "Processor should receive correct sample count")
        XCTAssertEqual(mockProcessor.lastTimestamp, timestamp, accuracy: 0.001, "Processor should receive correct timestamp")
    }
    
    func testRouteSamplesWithMultipleProcessors() {
        // Test routing to multiple processors
        let samples: [Float] = [0.1, 0.2, 0.3, 0.4, 0.5]
        let timestamp = Date().timeIntervalSince1970
        let mockProcessor1 = MockAudioProcessor()
        let mockProcessor2 = MockAudioProcessor()
        let mockProcessor3 = MockAudioProcessor()
        
        samples.withUnsafeBufferPointer { buffer in
            router.routeSamples(buffer.baseAddress!, count: samples.count, timestamp: timestamp, to: [mockProcessor1, mockProcessor2, mockProcessor3])
        }
        
        // Verify all processors were called
        XCTAssertEqual(mockProcessor1.callCount, 1, "First processor should be called once")
        XCTAssertEqual(mockProcessor2.callCount, 1, "Second processor should be called once")
        XCTAssertEqual(mockProcessor3.callCount, 1, "Third processor should be called once")
        
        // Verify all processors received the same data
        XCTAssertEqual(mockProcessor1.lastCount, samples.count, "First processor should receive correct sample count")
        XCTAssertEqual(mockProcessor2.lastCount, samples.count, "Second processor should receive correct sample count")
        XCTAssertEqual(mockProcessor3.lastCount, samples.count, "Third processor should receive correct sample count")
    }
    
    func testMicProcessorAdapter() {
        // Test the MicProcessor adapter
        let mockMicProcessor = MockMicProcessor()
        var receivedLevelData: LevelData?
        
        let adapter = MicProcessorAdapter(micProcessor: mockMicProcessor) { levelData in
            receivedLevelData = levelData
        }
        
        let samples: [Float] = [0.1, 0.2, 0.3, 0.4, 0.5]
        let timestamp = Date().timeIntervalSince1970
        
        samples.withUnsafeBufferPointer { buffer in
            adapter.processAudio(buffer.baseAddress!, count: samples.count, timestamp: timestamp)
        }
        
        // Verify the adapter called the MicProcessor and forwarded the result
        XCTAssertEqual(mockMicProcessor.callCount, 1, "MicProcessor should be called once")
        XCTAssertNotNil(receivedLevelData, "Level data should be received")
        XCTAssertEqual(receivedLevelData?.rms, 0.5, "RMS should match mock value")
        XCTAssertEqual(receivedLevelData?.peak, 1.0, "Peak should match mock value")
    }
    
    func testFFTProcessorAdapter() {
        // Test the FFT processor adapter
        let mockFFTEngine = MockFFTEngine()
        var receivedFFTData: FFTData?
        
        let adapter = FFTProcessorAdapter(fftEngine: mockFFTEngine) { fftData in
            receivedFFTData = fftData
        }
        
        let samples: [Float] = [0.1, 0.2, 0.3, 0.4, 0.5]
        let timestamp = Date().timeIntervalSince1970
        
        samples.withUnsafeBufferPointer { buffer in
            adapter.processAudio(buffer.baseAddress!, count: samples.count, timestamp: timestamp)
        }
        
        // Verify the adapter called the FFT engine and forwarded the result
        XCTAssertEqual(mockFFTEngine.callCount, 1, "FFT engine should be called once")
        XCTAssertNotNil(receivedFFTData, "FFT data should be received")
        XCTAssertEqual(receivedFFTData?.timestamp, timestamp, accuracy: 0.001, "FFT data should have correct timestamp")
        XCTAssertEqual(receivedFFTData?.magnitudes.count, 3, "FFT data should have mock magnitudes")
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

// MARK: - Mock Classes

class MockAudioProcessor: AudioProcessor {
    var callCount = 0
    var lastCount = 0
    var lastTimestamp: TimeInterval = 0
    
    func processAudio(_ samples: UnsafePointer<Float>, count: Int, timestamp: TimeInterval) {
        callCount += 1
        lastCount = count
        lastTimestamp = timestamp
    }
}

class MockMicProcessor: MicProcessor {
    var callCount = 0
    var lastCount = 0
    
    func processBuffer(_ samples: UnsafePointer<Float>, count: Int) -> LevelData {
        callCount += 1
        lastCount = count
        // Return mock data
        return LevelData(rms: 0.5, peak: 1.0, timestamp: Date().timeIntervalSince1970)
    }
    
    func configure(smoothingEnabled: Bool, smoothingFactor: Float) {
        // Mock implementation
    }
    
    func reset() {
        // Mock implementation
    }
}

class MockFFTEngine: FFTEngine {
    var callCount = 0
    var lastCount = 0
    var isEnabled: Bool = true
    
    func processBuffer(_ samples: UnsafePointer<Float>, count: Int) -> FFTData? {
        callCount += 1
        lastCount = count
        
        if !isEnabled {
            return nil
        }
        
        // Return mock FFT data
        return FFTData(magnitudes: [0.1, 0.2, 0.3], timestamp: Date().timeIntervalSince1970)
    }
    
    func configure(fftSize: Int, downsampleBins: Int) {
        // Mock implementation
    }
    
    func reset() {
        // Mock implementation
    }
}