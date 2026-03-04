import XCTest
import AVFoundation
@testable import RealtimeAudioAnalyzer

class FFTFunctionalityValidationTests: XCTestCase {
    
    // MARK: - Test Setup
    
    var fftEngine: RealtimeFFTEngine!
    
    override func setUp() {
        super.setUp()
        fftEngine = RealtimeFFTEngine(fftSize: 1024, downsampleBins: -1)
    }
    
    override func tearDown() {
        fftEngine = nil
        super.tearDown()
    }
    
    // MARK: - FFT Functionality Preservation Tests
    
    func testFFTProcessingWorksWhenEnabled() {
        // Test that FFT processing continues to work when enabled
        fftEngine.isEnabled = true
        
        // Generate a sine wave at known frequency for testing
        let sampleRate: Float = 48000.0
        let frequency: Float = 1000.0 // 1kHz test tone
        let samples = generateSineWave(frequency: frequency, sampleRate: sampleRate, duration: 0.1, amplitude: 0.5)
        
        let result = samples.withUnsafeBufferPointer { buffer in
            return fftEngine.processBuffer(buffer.baseAddress!, count: samples.count)
        }
        
        XCTAssertNotNil(result, "FFT engine should return data when enabled")
        XCTAssertGreaterThan(result?.magnitudes.count ?? 0, 0, "FFT result should have magnitudes")
        XCTAssertGreaterThan(result?.timestamp ?? 0, 0, "FFT result should have valid timestamp")
        
        // Verify the peak frequency is approximately correct
        if let magnitudes = result?.magnitudes {
            let binSize = sampleRate / Float(fftEngine.fftSize)
            let expectedBin = Int(frequency / binSize)
            
            // Find the peak bin
            var peakBin = 0
            var peakMagnitude: Float = 0
            for (index, magnitude) in magnitudes.enumerated() {
                if magnitude > peakMagnitude {
                    peakMagnitude = magnitude
                    peakBin = index
                }
            }
            
            // Allow some tolerance for the peak detection
            let tolerance = 3 // bins
            XCTAssertTrue(abs(peakBin - expectedBin) <= tolerance, 
                         "Peak frequency should be near expected bin. Expected: \(expectedBin), Got: \(peakBin)")
            XCTAssertGreaterThan(peakMagnitude, 0.1, "Peak magnitude should be significant for test tone")
        }
    }
    
    func testFFTFrequencyAnalysisAccuracy() {
        // Test that frequency analysis data is accurate
        fftEngine.isEnabled = true
        
        let sampleRate: Float = 48000.0
        let testFrequencies: [Float] = [440.0, 1000.0, 2000.0, 4000.0] // Test multiple frequencies
        
        for frequency in testFrequencies {
            let samples = generateSineWave(frequency: frequency, sampleRate: sampleRate, duration: 0.1, amplitude: 0.7)
            
            let result = samples.withUnsafeBufferPointer { buffer in
                return fftEngine.processBuffer(buffer.baseAddress!, count: samples.count)
            }
            
            XCTAssertNotNil(result, "FFT should process \(frequency)Hz tone")
            
            if let magnitudes = result?.magnitudes {
                let binSize = sampleRate / Float(fftEngine.fftSize)
                let expectedBin = Int(frequency / binSize)
                
                // Find peak bin
                var peakBin = 0
                var peakMagnitude: Float = 0
                for (index, magnitude) in magnitudes.enumerated() {
                    if magnitude > peakMagnitude {
                        peakMagnitude = magnitude
                        peakBin = index
                    }
                }
                
                // Verify frequency accuracy
                let tolerance = max(2, Int(0.05 * Float(expectedBin))) // 5% tolerance or 2 bins minimum
                XCTAssertTrue(abs(peakBin - expectedBin) <= tolerance,
                             "Frequency \(frequency)Hz: Expected bin \(expectedBin), got \(peakBin)")
                XCTAssertGreaterThan(peakMagnitude, 0.1, "Peak magnitude should be significant for \(frequency)Hz")
            }
        }
    }
    
    func testFFTWithDifferentBufferSizes() {
        // Test FFT with various buffer sizes to ensure robustness
        let testSizes = [256, 512, 1024, 2048]
        
        for size in testSizes {
            let testEngine = RealtimeFFTEngine(fftSize: size, downsampleBins: -1)
            testEngine.isEnabled = true
            
            let samples = generateSineWave(frequency: 1000.0, sampleRate: 48000.0, duration: 0.1, amplitude: 0.5)
            let processCount = min(samples.count, size)
            
            let result = samples.withUnsafeBufferPointer { buffer in
                return testEngine.processBuffer(buffer.baseAddress!, count: processCount)
            }
            
            XCTAssertNotNil(result, "FFT should work with size \(size)")
            XCTAssertEqual(result?.magnitudes.count, size / 2, "FFT should return \(size/2) bins for size \(size)")
        }
    }
    
    func testFFTDownsampling() {
        // Test FFT downsampling functionality
        let originalSize = 1024
        let downsampleSizes = [128, 256, 512]
        
        for downsampleSize in downsampleSizes {
            let testEngine = RealtimeFFTEngine(fftSize: originalSize, downsampleBins: downsampleSize)
            testEngine.isEnabled = true
            
            let samples = generateSineWave(frequency: 1000.0, sampleRate: 48000.0, duration: 0.1, amplitude: 0.5)
            
            let result = samples.withUnsafeBufferPointer { buffer in
                return testEngine.processBuffer(buffer.baseAddress!, count: samples.count)
            }
            
            XCTAssertNotNil(result, "FFT should work with downsampling to \(downsampleSize)")
            XCTAssertEqual(result?.magnitudes.count, downsampleSize, 
                          "Downsampled FFT should return \(downsampleSize) bins")
            
            // Verify downsampled data still contains the peak
            if let magnitudes = result?.magnitudes {
                let maxMagnitude = magnitudes.max() ?? 0
                XCTAssertGreaterThan(maxMagnitude, 0.1, "Downsampled FFT should preserve peak magnitude")
            }
        }
    }
    
    func testFFTPerformanceCharacteristics() {
        // Test FFT performance to ensure it meets real-time requirements
        fftEngine.isEnabled = true
        
        let samples = generateSineWave(frequency: 1000.0, sampleRate: 48000.0, duration: 0.1, amplitude: 0.5)
        let iterations = 100
        
        // Measure processing time
        let startTime = CFAbsoluteTimeGetCurrent()
        
        for _ in 0..<iterations {
            let _ = samples.withUnsafeBufferPointer { buffer in
                return fftEngine.processBuffer(buffer.baseAddress!, count: samples.count)
            }
        }
        
        let endTime = CFAbsoluteTimeGetCurrent()
        let totalTime = endTime - startTime
        let averageTime = totalTime / Double(iterations)
        
        // For real-time audio, FFT should complete well within buffer time
        // For 1024 samples at 48kHz, buffer time is ~21.3ms
        let bufferTime = Double(samples.count) / 48000.0 * 1000.0 // in milliseconds
        let maxAllowedTime = bufferTime * 0.5 // Should use less than 50% of buffer time
        
        XCTAssertLessThan(averageTime * 1000.0, maxAllowedTime, 
                         "FFT processing should complete within \(maxAllowedTime)ms, got \(averageTime * 1000.0)ms")
        
        print("FFT Performance: Average processing time: \(averageTime * 1000.0)ms for \(samples.count) samples")
        print("Buffer time: \(bufferTime)ms, Max allowed: \(maxAllowedTime)ms")
    }
    
    func testFFTConfigurationChanges() {
        // Test that FFT configuration changes work correctly
        fftEngine.isEnabled = true
        
        // Test initial configuration
        let samples1 = generateSineWave(frequency: 1000.0, sampleRate: 48000.0, duration: 0.1, amplitude: 0.5)
        let result1 = samples1.withUnsafeBufferPointer { buffer in
            return fftEngine.processBuffer(buffer.baseAddress!, count: samples1.count)
        }
        
        XCTAssertNotNil(result1, "Initial FFT configuration should work")
        let initialBinCount = result1?.magnitudes.count ?? 0
        
        // Change configuration
        fftEngine.configure(fftSize: 2048, downsampleBins: 256)
        
        // Test new configuration
        let samples2 = generateSineWave(frequency: 1000.0, sampleRate: 48000.0, duration: 0.1, amplitude: 0.5)
        let result2 = samples2.withUnsafeBufferPointer { buffer in
            return fftEngine.processBuffer(buffer.baseAddress!, count: samples2.count)
        }
        
        XCTAssertNotNil(result2, "FFT should work after configuration change")
        XCTAssertEqual(result2?.magnitudes.count, 256, "FFT should return 256 bins after reconfiguration")
        XCTAssertNotEqual(result2?.magnitudes.count, initialBinCount, "Bin count should change after reconfiguration")
    }
    
    func testFFTWithNoisySignal() {
        // Test FFT with noisy signal to ensure robustness
        fftEngine.isEnabled = true
        
        // Generate signal with noise
        let sampleRate: Float = 48000.0
        let frequency: Float = 1000.0
        let signalSamples = generateSineWave(frequency: frequency, sampleRate: sampleRate, duration: 0.1, amplitude: 0.5)
        let noisySamples = addNoise(to: signalSamples, noiseLevel: 0.1)
        
        let result = noisySamples.withUnsafeBufferPointer { buffer in
            return fftEngine.processBuffer(buffer.baseAddress!, count: noisySamples.count)
        }
        
        XCTAssertNotNil(result, "FFT should handle noisy signals")
        
        if let magnitudes = result?.magnitudes {
            // Should still be able to detect the main frequency peak
            let binSize = sampleRate / Float(fftEngine.fftSize)
            let expectedBin = Int(frequency / binSize)
            
            var peakBin = 0
            var peakMagnitude: Float = 0
            for (index, magnitude) in magnitudes.enumerated() {
                if magnitude > peakMagnitude {
                    peakMagnitude = magnitude
                    peakBin = index
                }
            }
            
            let tolerance = 5 // Allow more tolerance for noisy signals
            XCTAssertTrue(abs(peakBin - expectedBin) <= tolerance,
                         "Should detect peak frequency even with noise. Expected: \(expectedBin), Got: \(peakBin)")
        }
    }
    
    func testFFTReset() {
        // Test FFT reset functionality
        fftEngine.isEnabled = true
        
        // Process some data
        let samples = generateSineWave(frequency: 1000.0, sampleRate: 48000.0, duration: 0.1, amplitude: 0.5)
        let _ = samples.withUnsafeBufferPointer { buffer in
            return fftEngine.processBuffer(buffer.baseAddress!, count: samples.count)
        }
        
        // Reset FFT
        fftEngine.reset()
        
        // Should still work after reset
        let result = samples.withUnsafeBufferPointer { buffer in
            return fftEngine.processBuffer(buffer.baseAddress!, count: samples.count)
        }
        
        XCTAssertNotNil(result, "FFT should work after reset")
        XCTAssertGreaterThan(result?.magnitudes.count ?? 0, 0, "FFT should return data after reset")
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
    
    private func addNoise(to samples: [Float], noiseLevel: Float) -> [Float] {
        var noisySamples = samples
        
        for i in 0..<noisySamples.count {
            let noise = (Float.random(in: -1.0...1.0)) * noiseLevel
            noisySamples[i] += noise
        }
        
        return noisySamples
    }
}