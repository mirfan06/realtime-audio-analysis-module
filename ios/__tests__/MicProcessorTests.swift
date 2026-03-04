import XCTest
@testable import RealtimeAudioAnalyzer

class MicProcessorTests: XCTestCase {
    
    var micProcessor: RealtimeMicProcessor!
    
    override func setUp() {
        super.setUp()
        micProcessor = RealtimeMicProcessor()
    }
    
    override func tearDown() {
        micProcessor = nil
        super.tearDown()
    }
    
    func testProcessBufferWithValidInput() {
        // Create test audio samples
        let samples: [Float] = [0.1, 0.2, -0.1, -0.2, 0.3, -0.3]
        
        let result = samples.withUnsafeBufferPointer { buffer in
            return micProcessor.processBuffer(buffer.baseAddress!, count: samples.count)
        }
        
        // Verify result is valid
        XCTAssertGreaterThan(result.rms, 0.0, "RMS should be greater than 0 for non-zero input")
        XCTAssertGreaterThan(result.peak, 0.0, "Peak should be greater than 0 for non-zero input")
        XCTAssertGreaterThan(result.timestamp, 0.0, "Timestamp should be valid")
        
        // Peak should be the maximum absolute value
        XCTAssertEqual(result.peak, 0.3, accuracy: 0.001, "Peak should match maximum absolute value")
    }
    
    func testProcessBufferWithZeroInput() {
        // Create silent audio samples
        let samples: [Float] = [0.0, 0.0, 0.0, 0.0]
        
        let result = samples.withUnsafeBufferPointer { buffer in
            return micProcessor.processBuffer(buffer.baseAddress!, count: samples.count)
        }
        
        // Verify result for silence
        XCTAssertEqual(result.rms, 0.0, accuracy: 0.001, "RMS should be 0 for silent input")
        XCTAssertEqual(result.peak, 0.0, accuracy: 0.001, "Peak should be 0 for silent input")
    }
    
    // MARK: - Compatibility Tests (Requirements 8.1, 8.2, 8.3)
    
    func testRMSCompatibilityWithOriginal() {
        // Test that RMS values match expected calculations from original implementation
        let testCases = [
            ([Float(0.5), Float(0.5), Float(0.5), Float(0.5)], Float(0.5)), // Constant signal
            ([Float(1.0), Float(-1.0), Float(1.0), Float(-1.0)], Float(1.0)), // Alternating signal
            ([Float(0.1), Float(0.2), Float(0.3), Float(0.4)], Float(sqrt(0.3/4))), // Increasing signal
            ([Float(0.0), Float(0.0), Float(0.0), Float(0.0)], Float(0.0)) // Silence
        ]
        
        for (samples, expectedRms) in testCases {
            let result = samples.withUnsafeBufferPointer { buffer in
                return micProcessor.processBuffer(buffer.baseAddress!, count: samples.count)
            }
            
            XCTAssertEqual(result.rms, expectedRms, accuracy: 0.001, 
                          "RMS should match original implementation for samples: \(samples)")
        }
    }
    
    func testPeakCompatibilityWithOriginal() {
        // Test that peak values match expected calculations from original implementation
        let testCases = [
            ([Float(0.5), Float(-0.3), Float(0.7), Float(-0.2)], Float(0.7)), // Mixed positive/negative
            ([Float(-0.8), Float(-0.1), Float(-0.5), Float(-0.3)], Float(0.8)), // All negative
            ([Float(0.1), Float(0.2), Float(0.3), Float(0.4)], Float(0.4)), // Increasing
            ([Float(0.0), Float(0.0), Float(0.0), Float(0.0)], Float(0.0)) // Silence
        ]
        
        for (samples, expectedPeak) in testCases {
            let result = samples.withUnsafeBufferPointer { buffer in
                return micProcessor.processBuffer(buffer.baseAddress!, count: samples.count)
            }
            
            XCTAssertEqual(result.peak, expectedPeak, accuracy: 0.001,
                          "Peak should match original implementation for samples: \(samples)")
        }
    }
    
    func testSmoothingCompatibilityWithOriginal() {
        // Test that smoothing behavior matches original implementation
        micProcessor.configure(smoothingEnabled: true, smoothingFactor: 0.1)
        
        let samples: [Float] = [0.5, 0.5, 0.5, 0.5]
        
        // Process multiple times to test smoothing convergence
        var results: [LevelData] = []
        for _ in 0..<10 {
            let result = samples.withUnsafeBufferPointer { buffer in
                return micProcessor.processBuffer(buffer.baseAddress!, count: samples.count)
            }
            results.append(result)
        }
        
        // Verify smoothing behavior matches expected exponential smoothing
        XCTAssertTrue(results.count >= 2, "Should have multiple results for smoothing test")
        
        // First result should be different from raw calculation due to smoothing
        let rawRms = Float(0.5) // Expected RMS for constant 0.5 signal
        XCTAssertNotEqual(results[0].rms, rawRms, accuracy: 0.001,
                         "First smoothed result should differ from raw RMS")
        
        // Results should converge towards the target value
        let lastResult = results.last!
        XCTAssertLessThan(abs(lastResult.rms - rawRms), 0.1,
                         "Smoothed RMS should converge towards target value")
    }
    
    func testErrorHandlingCompatibilityWithOriginal() {
        // Test that error handling matches original implementation behavior
        
        // Test with null pointer (should handle gracefully)
        let result = micProcessor.processBuffer(nil, count: 0)
        XCTAssertEqual(result.rms, 0.0, "Should handle null pointer gracefully")
        XCTAssertEqual(result.peak, 0.0, "Should handle null pointer gracefully")
        
        // Test with zero count
        let samples: [Float] = [0.1, 0.2, 0.3]
        let zeroCountResult = samples.withUnsafeBufferPointer { buffer in
            return micProcessor.processBuffer(buffer.baseAddress!, count: 0)
        }
        XCTAssertEqual(zeroCountResult.rms, 0.0, "Should handle zero count gracefully")
        XCTAssertEqual(zeroCountResult.peak, 0.0, "Should handle zero count gracefully")
        
        // Test with very large values (should not crash or produce invalid results)
        let largeSamples: [Float] = [1000.0, -1000.0, 2000.0, -2000.0]
        let largeResult = largeSamples.withUnsafeBufferPointer { buffer in
            return micProcessor.processBuffer(buffer.baseAddress!, count: largeSamples.count)
        }
        XCTAssertFalse(largeResult.rms.isNaN, "Should not produce NaN for large values")
        XCTAssertFalse(largeResult.peak.isNaN, "Should not produce NaN for large values")
        XCTAssertFalse(largeResult.rms.isInfinite, "Should not produce infinite values")
        XCTAssertFalse(largeResult.peak.isInfinite, "Should not produce infinite values")
    }
    
    func testIntegrationWithSmoother() {
        // Test integration between MicProcessor and LevelSmoother
        let levelSmoother = LevelSmoother()
        levelSmoother.configure(enabled: true, factor: 0.2)
        
        let samples: [Float] = [0.3, 0.4, 0.5, 0.6]
        
        // Process audio and apply smoothing
        let levelData = samples.withUnsafeBufferPointer { buffer in
            return micProcessor.processBuffer(buffer.baseAddress!, count: samples.count)
        }
        
        let smoothedData = levelSmoother.smooth(rms: levelData.rms, peak: levelData.peak)
        
        // Verify integration works correctly
        XCTAssertGreaterThan(smoothedData.rms, 0.0, "Smoothed RMS should be valid")
        XCTAssertGreaterThan(smoothedData.peak, 0.0, "Smoothed peak should be valid")
        
        // Smoothed values should be different from original (unless this is first call)
        // This tests that the integration is working
        XCTAssertTrue(smoothedData.rms > 0 && smoothedData.peak > 0, 
                     "Integration should produce valid smoothed values")
    }

    func testProcessBufferWithEmptyInput() {
        let samples: [Float] = []
        
        let result = samples.withUnsafeBufferPointer { buffer in
            return micProcessor.processBuffer(buffer.baseAddress, count: 0)
        }
        
        // Should handle empty input gracefully
        XCTAssertEqual(result.rms, 0.0, "RMS should be 0 for empty input")
        XCTAssertEqual(result.peak, 0.0, "Peak should be 0 for empty input")
    }
    
    func testSmoothingConfiguration() {
        // Configure smoothing
        micProcessor.configure(smoothingEnabled: true, smoothingFactor: 0.5)
        
        // Process same input twice to test smoothing
        let samples: [Float] = [1.0, 0.0, -1.0, 0.0]
        
        let result1 = samples.withUnsafeBufferPointer { buffer in
            return micProcessor.processBuffer(buffer.baseAddress!, count: samples.count)
        }
        
        let result2 = samples.withUnsafeBufferPointer { buffer in
            return micProcessor.processBuffer(buffer.baseAddress!, count: samples.count)
        }
        
        // With smoothing, second result should be different (smoothed)
        // This is a basic test - exact values depend on smoothing implementation
        XCTAssertGreaterThan(result1.rms, 0.0, "First RMS should be greater than 0")
        XCTAssertGreaterThan(result2.rms, 0.0, "Second RMS should be greater than 0")
    }
    
    func testReset() {
        // Configure smoothing and process some data
        micProcessor.configure(smoothingEnabled: true, smoothingFactor: 0.5)
        
        let samples: [Float] = [1.0, -1.0, 1.0, -1.0]
        _ = samples.withUnsafeBufferPointer { buffer in
            return micProcessor.processBuffer(buffer.baseAddress!, count: samples.count)
        }
        
        // Reset and process silence
        micProcessor.reset()
        
        let silentSamples: [Float] = [0.0, 0.0, 0.0, 0.0]
        let result = silentSamples.withUnsafeBufferPointer { buffer in
            return micProcessor.processBuffer(buffer.baseAddress!, count: silentSamples.count)
        }
        
        // After reset, silent input should produce zero output
        XCTAssertEqual(result.rms, 0.0, accuracy: 0.001, "RMS should be 0 after reset with silent input")
        XCTAssertEqual(result.peak, 0.0, accuracy: 0.001, "Peak should be 0 after reset with silent input")
    }
    
    // MARK: - Testing and Validation Interface Tests
    
    func testProcessTestBuffer() {
        // Requirement 6.1, 6.4: Clean interface for test audio data injection
        let testSamples: [Float] = [0.5, -0.5, 0.8, -0.3]
        
        let result = micProcessor.processTestBuffer(testSamples)
        
        XCTAssertGreaterThan(result.rms, 0.0, "RMS should be greater than 0 for test input")
        XCTAssertEqual(result.peak, 0.8, accuracy: 0.001, "Peak should match maximum absolute value")
        XCTAssertGreaterThan(result.timestamp, 0.0, "Timestamp should be valid")
    }
    
    func testProcessLevelSequence() {
        // Requirement 6.3: Testable smoothing engine with synthetic sequences
        micProcessor.configure(smoothingEnabled: true, smoothingFactor: 0.3)
        
        let rmsSequence: [Float] = [0.1, 0.2, 0.3, 0.4]
        let peakSequence: [Float] = [0.2, 0.4, 0.6, 0.8]
        
        let results = micProcessor.processLevelSequence(rmsSequence: rmsSequence, peakSequence: peakSequence)
        
        XCTAssertEqual(results.count, 4, "Should return same number of results as input")
        
        // First result should be close to input (no previous smoothing)
        XCTAssertEqual(results[0].rms, 0.1, accuracy: 0.05, "First RMS should be close to input")
        XCTAssertEqual(results[0].peak, 0.2, accuracy: 0.05, "First peak should be close to input")
        
        // Later results should show smoothing effect
        XCTAssertLessThan(results[3].rms, 0.4, "Final RMS should be smoothed (less than raw input)")
        XCTAssertLessThan(results[3].peak, 0.8, "Final peak should be smoothed (less than raw input)")
    }
    
    func testProcessLevelSequenceWithMismatchedArrays() {
        let rmsSequence: [Float] = [0.1, 0.2]
        let peakSequence: [Float] = [0.2, 0.4, 0.6] // Different size
        
        let results = micProcessor.processLevelSequence(rmsSequence: rmsSequence, peakSequence: peakSequence)
        
        XCTAssertEqual(results.count, 0, "Should return empty array for mismatched input sizes")
    }
    
    func testGetInternalState() {
        // Requirement 6.5: Expose internal state for debugging
        micProcessor.configure(smoothingEnabled: true, smoothingFactor: 0.7)
        
        // Process some data to change internal state
        let testSamples: [Float] = [0.5, -0.5]
        _ = micProcessor.processTestBuffer(testSamples)
        
        let state = micProcessor.getInternalState()
        
        XCTAssertTrue(state.smoothingEnabled, "State should reflect smoothing enabled")
        XCTAssertEqual(state.smoothingFactor, 0.7, accuracy: 0.001, "State should reflect smoothing factor")
        XCTAssertGreaterThan(state.smoothRms, 0.0, "State should show non-zero smoothed RMS")
        XCTAssertGreaterThan(state.smoothPeak, 0.0, "State should show non-zero smoothed peak")
    }
    
    func testSetInternalState() {
        // Requirement 6.2: Deterministic output for identical inputs
        let initialState = MicProcessorState(
            smoothingEnabled: true,
            smoothingFactor: 0.4,
            smoothRms: 0.1,
            smoothPeak: 0.2
        )
        
        micProcessor.setInternalState(initialState)
        
        let retrievedState = micProcessor.getInternalState()
        
        XCTAssertEqual(retrievedState.smoothingEnabled, initialState.smoothingEnabled, "Smoothing enabled should match")
        XCTAssertEqual(retrievedState.smoothingFactor, initialState.smoothingFactor, accuracy: 0.001, "Smoothing factor should match")
        XCTAssertEqual(retrievedState.smoothRms, initialState.smoothRms, accuracy: 0.001, "Smooth RMS should match")
        XCTAssertEqual(retrievedState.smoothPeak, initialState.smoothPeak, accuracy: 0.001, "Smooth peak should match")
    }
    
    func testDeterministicOutput() {
        // Requirement 6.2: Deterministic output for identical inputs
        let testState = MicProcessorState(
            smoothingEnabled: true,
            smoothingFactor: 0.5,
            smoothRms: 0.0,
            smoothPeak: 0.0
        )
        
        let testSamples: [Float] = [0.3, -0.4, 0.2, -0.1]
        
        // First run
        micProcessor.setInternalState(testState)
        let result1 = micProcessor.processTestBuffer(testSamples)
        
        // Second run with same state
        micProcessor.setInternalState(testState)
        let result2 = micProcessor.processTestBuffer(testSamples)
        
        // Results should be identical
        XCTAssertEqual(result1.rms, result2.rms, accuracy: 0.0001, "RMS should be deterministic")
        XCTAssertEqual(result1.peak, result2.peak, accuracy: 0.0001, "Peak should be deterministic")
    }
}