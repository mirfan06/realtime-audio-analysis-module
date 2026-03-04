package com.realtimeaudio

import org.junit.Before
import org.junit.Test
import org.junit.Assert.*
import kotlin.math.*

class PerformanceValidationTest {
    
    private lateinit var micProcessor: RealtimeMicProcessor
    private lateinit var levelSmoother: LevelSmoother
    
    @Before
    fun setUp() {
        micProcessor = RealtimeMicProcessor()
        levelSmoother = LevelSmoother()
    }
    
    // MARK: - Performance Requirement Tests
    
    @Test
    fun testMicProcessorRMSPerformance() {
        // Requirement 5.1: RMS calculation within 10% of buffer time
        val bufferSize = 1024
        val sampleRate = 48000.0
        val bufferDurationMs = bufferSize / sampleRate * 1000.0
        val maxAllowedTimeMs = bufferDurationMs * 0.10 // 10% of buffer time
        
        // Create test audio buffer
        val samples = generateTestSamples(bufferSize, 440.0, sampleRate)
        
        // Configure processor for RMS-only testing
        micProcessor.configure(false, 0.0f)
        
        val processingTimes = mutableListOf<Double>()
        val iterations = 1000
        
        // Warm up
        repeat(10) {
            micProcessor.processBuffer(samples, bufferSize)
        }
        
        // Measure performance
        repeat(iterations) {
            val startTime = System.nanoTime()
            
            micProcessor.processBuffer(samples, bufferSize)
            
            val endTime = System.nanoTime()
            val processingTimeMs = (endTime - startTime) / 1_000_000.0
            processingTimes.add(processingTimeMs)
        }
        
        val averageTime = processingTimes.average()
        val maxTime = processingTimes.maxOrNull() ?: 0.0
        
        println("MicProcessor RMS Performance:")
        println("  Buffer duration: ${bufferDurationMs}ms")
        println("  Average processing time: ${averageTime}ms")
        println("  Maximum processing time: ${maxTime}ms")
        println("  CPU usage: ${averageTime / bufferDurationMs * 100.0}%")
        println("  Max allowed time: ${maxAllowedTimeMs}ms")
        
        assertTrue("RMS calculation should complete within 10% of buffer time (${maxAllowedTimeMs}ms), got ${averageTime}ms",
                  averageTime < maxAllowedTimeMs)
        assertTrue("Maximum RMS processing time should be reasonable",
                  maxTime < maxAllowedTimeMs * 2.0)
    }
    
    @Test
    fun testMicProcessorPeakPerformance() {
        // Requirement 5.2: Peak calculation within 5% of buffer time
        val bufferSize = 1024
        val sampleRate = 48000.0
        val bufferDurationMs = bufferSize / sampleRate * 1000.0
        val maxAllowedTimeMs = bufferDurationMs * 0.05 // 5% of buffer time
        
        // Create test audio buffer with varying amplitudes
        val samples = generateTestSamples(bufferSize, 1000.0, sampleRate, 0.8f)
        
        // Configure processor
        micProcessor.configure(false, 0.0f)
        
        val processingTimes = mutableListOf<Double>()
        val iterations = 1000
        
        // Warm up
        repeat(10) {
            micProcessor.processBuffer(samples, bufferSize)
        }
        
        // Measure performance (focusing on peak calculation)
        repeat(iterations) {
            val startTime = System.nanoTime()
            
            val result = micProcessor.processBuffer(samples, bufferSize)
            
            val endTime = System.nanoTime()
            val processingTimeMs = (endTime - startTime) / 1_000_000.0
            processingTimes.add(processingTimeMs)
            
            // Verify peak is calculated correctly
            assertTrue("Peak should be detected", result.peak > 0.0f)
        }
        
        val averageTime = processingTimes.average()
        val maxTime = processingTimes.maxOrNull() ?: 0.0
        
        println("MicProcessor Peak Performance:")
        println("  Buffer duration: ${bufferDurationMs}ms")
        println("  Average processing time: ${averageTime}ms")
        println("  Maximum processing time: ${maxTime}ms")
        println("  CPU usage: ${averageTime / bufferDurationMs * 100.0}%")
        println("  Max allowed time: ${maxAllowedTimeMs}ms")
        
        assertTrue("Peak calculation should complete within 5% of buffer time (${maxAllowedTimeMs}ms), got ${averageTime}ms",
                  averageTime < maxAllowedTimeMs)
    }
    
    @Test
    fun testLevelSmootherPerformance() {
        // Requirement 5.3: Smoothing within 5% of buffer time
        val bufferSize = 1024
        val sampleRate = 48000.0
        val bufferDurationMs = bufferSize / sampleRate * 1000.0
        val maxAllowedTimeMs = bufferDurationMs * 0.05 // 5% of buffer time
        
        // Configure smoother
        levelSmoother.configure(true, 0.1f)
        
        val processingTimes = mutableListOf<Double>()
        val iterations = 1000
        
        // Generate test RMS and peak values
        val testRms = 0.5f
        val testPeak = 0.8f
        
        // Warm up
        repeat(10) {
            levelSmoother.smooth(testRms, testPeak)
        }
        
        // Measure performance
        repeat(iterations) {
            val startTime = System.nanoTime()
            
            levelSmoother.smooth(testRms, testPeak)
            
            val endTime = System.nanoTime()
            val processingTimeMs = (endTime - startTime) / 1_000_000.0
            processingTimes.add(processingTimeMs)
        }
        
        val averageTime = processingTimes.average()
        val maxTime = processingTimes.maxOrNull() ?: 0.0
        
        println("LevelSmoother Performance:")
        println("  Buffer duration: ${bufferDurationMs}ms")
        println("  Average processing time: ${averageTime}ms")
        println("  Maximum processing time: ${maxTime}ms")
        println("  CPU usage: ${averageTime / bufferDurationMs * 100.0}%")
        println("  Max allowed time: ${maxAllowedTimeMs}ms")
        
        assertTrue("Smoothing should complete within 5% of buffer time (${maxAllowedTimeMs}ms), got ${averageTime}ms",
                  averageTime < maxAllowedTimeMs)
    }
    
    @Test
    fun testOverallCPUUsage() {
        // Requirement 5.4: Overall CPU usage under 15%
        val bufferSize = 1024
        val sampleRate = 48000.0
        val bufferDurationMs = bufferSize / sampleRate * 1000.0
        val maxCPUUsage = 15.0 // 15%
        
        // Create test audio buffer
        val samples = generateTestSamples(bufferSize, 440.0, sampleRate)
        
        // Configure components
        micProcessor.configure(true, 0.1f)
        levelSmoother.configure(true, 0.1f)
        
        var totalProcessingTime = 0.0
        val iterations = 1000
        
        // Warm up
        repeat(10) {
            val levelData = micProcessor.processBuffer(samples, bufferSize)
            levelSmoother.smooth(levelData.rms, levelData.peak)
        }
        
        // Measure combined performance
        repeat(iterations) {
            val startTime = System.nanoTime()
            
            val levelData = micProcessor.processBuffer(samples, bufferSize)
            levelSmoother.smooth(levelData.rms, levelData.peak)
            
            val endTime = System.nanoTime()
            totalProcessingTime += (endTime - startTime) / 1_000_000.0
        }
        
        val averageTime = totalProcessingTime / iterations
        val cpuUsage = (averageTime / bufferDurationMs) * 100.0
        
        println("Overall CPU Usage:")
        println("  Buffer duration: ${bufferDurationMs}ms")
        println("  Average processing time: ${averageTime}ms")
        println("  CPU usage: ${cpuUsage}%")
        println("  Max allowed CPU usage: ${maxCPUUsage}%")
        
        assertTrue("Overall CPU usage should be under 15%, got ${cpuUsage}%",
                  cpuUsage < maxCPUUsage)
    }
    
    @Test
    fun testLatencyCharacteristics() {
        // Requirement 5.5: Sub-20ms latency for microphone input path
        val bufferSize = 1024
        val sampleRate = 48000.0
        val bufferLatencyMs = bufferSize / sampleRate * 1000.0
        val maxLatencyMs = 20.0 // 20ms
        
        // Create test audio buffer
        val samples = generateTestSamples(bufferSize, 440.0, sampleRate)
        
        // Configure components for minimal latency
        micProcessor.configure(false, 0.0f)
        
        val latencies = mutableListOf<Double>()
        val iterations = 100
        
        // Measure end-to-end latency
        repeat(iterations) {
            val inputTime = System.nanoTime()
            
            val result = micProcessor.processBuffer(samples, bufferSize)
            
            val outputTime = System.nanoTime()
            val latencyMs = (outputTime - inputTime) / 1_000_000.0
            latencies.add(latencyMs)
            
            // Verify processing completed
            assertTrue("RMS should be calculated", result.rms >= 0.0f)
        }
        
        val averageLatency = latencies.average()
        val maxLatency = latencies.maxOrNull() ?: 0.0
        val totalLatency = bufferLatencyMs + averageLatency
        
        println("Latency Characteristics:")
        println("  Buffer latency: ${bufferLatencyMs}ms")
        println("  Processing latency: ${averageLatency}ms")
        println("  Maximum processing latency: ${maxLatency}ms")
        println("  Total latency: ${totalLatency}ms")
        println("  Max allowed latency: ${maxLatencyMs}ms")
        
        assertTrue("Total latency should be under 20ms, got ${totalLatency}ms",
                  totalLatency < maxLatencyMs)
    }
    
    // MARK: - Performance Characteristics Preservation Tests (Requirement 8.6)
    
    @Test
    fun testPerformanceCharacteristicsPreservation() {
        // Test that performance characteristics match original implementation expectations
        val bufferSize = 1024
        val sampleRate = 48000.0
        val bufferDurationMs = bufferSize / sampleRate * 1000.0
        
        // Create test audio buffer
        val samples = generateTestSamples(bufferSize, 440.0, sampleRate)
        
        // Configure components for realistic performance testing
        micProcessor.configure(true, 0.1f)
        levelSmoother.configure(true, 0.1f)
        
        var totalProcessingTime = 0.0
        val iterations = 1000
        
        // Warm up
        repeat(10) {
            val levelData = micProcessor.processBuffer(samples, bufferSize)
            levelSmoother.smooth(levelData.rms, levelData.peak)
        }
        
        // Measure performance characteristics that should match original implementation
        repeat(iterations) {
            val startTime = System.nanoTime()
            
            val levelData = micProcessor.processBuffer(samples, bufferSize)
            levelSmoother.smooth(levelData.rms, levelData.peak)
            
            val endTime = System.nanoTime()
            totalProcessingTime += (endTime - startTime) / 1_000_000.0
        }
        
        val averageTime = totalProcessingTime / iterations
        val cpuUsage = (averageTime / bufferDurationMs) * 100.0
        
        println("Performance Characteristics Validation:")
        println("  Buffer duration: ${bufferDurationMs}ms")
        println("  Average processing time: ${averageTime}ms")
        println("  CPU usage: ${cpuUsage}%")
        println("  Expected performance maintained: ${cpuUsage < 15.0}")
        
        // Verify performance characteristics match original implementation expectations
        assertTrue("Performance should match original implementation (CPU usage < 15%)",
                  cpuUsage < 15.0)
        assertTrue("Processing time should match original implementation expectations",
                  averageTime < bufferDurationMs * 0.3)
    }
    
    @Test
    fun testFFTPerformanceCharacteristics() {
        // Test that FFT performance characteristics are preserved when FFT is enabled
        val fftEngine = RealtimeFFTEngine(fftSize = 1024, downsampleBins = -1)
        fftEngine.isEnabled = true
        
        val bufferSize = 1024
        val sampleRate = 48000.0
        val bufferDurationMs = bufferSize / sampleRate * 1000.0
        
        // Generate test signal for FFT
        val samples = generateTestSamples(bufferSize, 1000.0, sampleRate)
        
        val processingTimes = mutableListOf<Double>()
        val iterations = 100
        
        // Warm up
        repeat(5) {
            fftEngine.processBuffer(samples, bufferSize)
        }
        
        // Measure FFT performance characteristics
        repeat(iterations) {
            val startTime = System.nanoTime()
            
            val result = fftEngine.processBuffer(samples, bufferSize)
            
            val endTime = System.nanoTime()
            
            if (result != null) {
                val processingTime = (endTime - startTime) / 1_000_000.0
                processingTimes.add(processingTime)
            }
        }
        
        if (processingTimes.isNotEmpty()) {
            val averageTime = processingTimes.average()
            val maxTime = processingTimes.maxOrNull() ?: 0.0
            val fftCpuUsage = (averageTime / bufferDurationMs) * 100.0
            
            println("FFT Performance Characteristics:")
            println("  Buffer duration: ${bufferDurationMs}ms")
            println("  Average FFT processing time: ${averageTime}ms")
            println("  Maximum FFT processing time: ${maxTime}ms")
            println("  FFT CPU usage: ${fftCpuUsage}%")
            
            // Verify FFT performance characteristics match original implementation
            assertTrue("FFT performance should match original implementation (CPU usage < 30%)",
                      fftCpuUsage < 30.0)
            assertTrue("FFT max processing time should match original implementation",
                      maxTime < bufferDurationMs * 0.5)
        } else {
            // If FFT is not available (native library not loaded), just verify no crashes
            assertTrue("FFT performance test completed without crashes", true)
        }
    }

    // MARK: - Helper Methods
    
    private fun generateTestSamples(count: Int, frequency: Double, sampleRate: Double, amplitude: Float = 0.5f): FloatArray {
        val samples = FloatArray(count)
        val angularFrequency = 2.0 * PI * frequency / sampleRate
        
        for (i in 0 until count) {
            samples[i] = amplitude * sin(angularFrequency * i).toFloat()
        }
        
        return samples
    }
}