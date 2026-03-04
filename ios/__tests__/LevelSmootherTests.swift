import XCTest
@testable import RealtimeAudioAnalyzer

class LevelSmootherTests: XCTestCase {

    func testSmootherInitialization() {
        let smoother = LevelSmoother()
        
        // Test initial state - should pass through values when disabled
        let result = smoother.smooth(rms: 0.5, peak: 0.8)
        XCTAssertEqual(result.rms, 0.5, accuracy: 0.001)
        XCTAssertEqual(result.peak, 0.8, accuracy: 0.001)
    }

    func testSmootherDisabled() {
        let smoother = LevelSmoother()
        smoother.configure(enabled: false, factor: 0.3)
        
        // Should pass through values without smoothing
        let result1 = smoother.smooth(rms: 0.5, peak: 0.8)
        XCTAssertEqual(result1.rms, 0.5, accuracy: 0.001)
        XCTAssertEqual(result1.peak, 0.8, accuracy: 0.001)
        
        let result2 = smoother.smooth(rms: 0.2, peak: 0.9)
        XCTAssertEqual(result2.rms, 0.2, accuracy: 0.001)
        XCTAssertEqual(result2.peak, 0.9, accuracy: 0.001)
    }

    func testSmootherEnabled() {
        let smoother = LevelSmoother()
        smoother.configure(enabled: true, factor: 0.5)
        
        // First call should initialize smoothed values
        let result1 = smoother.smooth(rms: 1.0, peak: 1.0)
        XCTAssertEqual(result1.rms, 0.5, accuracy: 0.001)  // 0 + (1.0 - 0) * 0.5
        XCTAssertEqual(result1.peak, 0.5, accuracy: 0.001)
        
        // Second call should continue smoothing
        let result2 = smoother.smooth(rms: 1.0, peak: 1.0)
        XCTAssertEqual(result2.rms, 0.75, accuracy: 0.001)  // 0.5 + (1.0 - 0.5) * 0.5
        XCTAssertEqual(result2.peak, 0.75, accuracy: 0.001)
    }

    func testSmootherReset() {
        let smoother = LevelSmoother()
        smoother.configure(enabled: true, factor: 0.5)
        
        // Build up some smoothed state
        smoother.smooth(rms: 1.0, peak: 1.0)
        smoother.smooth(rms: 1.0, peak: 1.0)
        
        // Reset should clear state
        smoother.reset()
        
        // Next call should start from zero again
        let result = smoother.smooth(rms: 1.0, peak: 1.0)
        XCTAssertEqual(result.rms, 0.5, accuracy: 0.001)
        XCTAssertEqual(result.peak, 0.5, accuracy: 0.001)
    }

    func testSmootherFactorClamping() {
        let smoother = LevelSmoother()
        
        // Test factor clamping to valid range
        smoother.configure(enabled: true, factor: -0.5)  // Should clamp to 0.0
        let result1 = smoother.smooth(rms: 1.0, peak: 1.0)
        XCTAssertEqual(result1.rms, 0.0, accuracy: 0.001)  // No change with factor 0.0
        XCTAssertEqual(result1.peak, 0.0, accuracy: 0.001)
        
        smoother.configure(enabled: true, factor: 1.5)  // Should clamp to 1.0
        let result2 = smoother.smooth(rms: 1.0, peak: 1.0)
        XCTAssertEqual(result2.rms, 1.0, accuracy: 0.001)  // Full change with factor 1.0
        XCTAssertEqual(result2.peak, 1.0, accuracy: 0.001)
    }

    func testIndependentRmsAndPeakSmoothing() {
        let smoother = LevelSmoother()
        smoother.configure(enabled: true, factor: 0.5)
        
        // Test that RMS and peak are smoothed independently
        let result1 = smoother.smooth(rms: 0.8, peak: 0.2)
        XCTAssertEqual(result1.rms, 0.4, accuracy: 0.001)   // RMS: 0 + (0.8 - 0) * 0.5
        XCTAssertEqual(result1.peak, 0.1, accuracy: 0.001)  // Peak: 0 + (0.2 - 0) * 0.5
        
        let result2 = smoother.smooth(rms: 0.2, peak: 0.8)
        XCTAssertEqual(result2.rms, 0.3, accuracy: 0.001)   // RMS: 0.4 + (0.2 - 0.4) * 0.5
        XCTAssertEqual(result2.peak, 0.45, accuracy: 0.001) // Peak: 0.1 + (0.8 - 0.1) * 0.5
    }
}