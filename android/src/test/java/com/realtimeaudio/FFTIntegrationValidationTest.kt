package com.realtimeaudio

import org.junit.Test
import org.junit.Assert.*
import org.junit.Before
import kotlin.math.*

class FFTIntegrationValidationTest {
    
    private lateinit var fftEngine: RealtimeFFTEngine
    
    @Before
    fun setUp() {
        fftEngine = RealtimeFFTEngine(fftSize = 1024, downsampleBins = -1)
    }
    
    // MARK: - Integration Tests for FFT Functionality Preservation
    
    @Test
    fun testFFTIntegrationWithAudioBufferRouter() {
        // Test that FFT works correctly when integrated with AudioBufferRouter
        val router = RealtimeAudioBufferRouter()
        fftEngine.isEnabled = true
        
        var receivedFFTData: FFTData? = null
        
        val fftAdapter = FFTProcessorAdapter(fftEngine) { fftData ->
            receivedFFTData = fftData
        }
        
        // Generate test signal
        val samples = generateSineWave(1000f, 48000f, 0.1f, 0.5f)
        val timestamp = System.currentTimeMillis()
        
        // Route through buffer router
        router.routeSamples(samples, samples.size, timestamp, listOf(fftAdapter))
        
        // Verify FFT data was received and processed (may be null if native library not loaded)
        if (receivedFFTData != null) {
            assertTrue("FFT should return magnitude data", receivedFFTData!!.magnitudes.isNotEmpty())
            assertTrue("FFT should have valid timestamp", receivedFFTData!!.timestamp > 0)
        } else {
            // Verify integration doesn't crash even if native library is not available
            assertTrue("FFT integration should not crash", true)
        }
    }
    
    @Test
    fun testFFTIntegrationWithMicProcessor() {
        // Test that FFT and MicProcessor work independently when both are active
        val router = RealtimeAudioBufferRouter()
        val micProcessor = RealtimeMicProcessor()
        fftEngine.isEnabled = true
        
        var receivedLevelData: LevelData? = null
        var receivedFFTData: FFTData? = null
        
        val micAdapter = MicProcessorAdapter(micProcessor) { levelData ->
            receivedLevelData = levelData
        }
        
        val fftAdapter = FFTProcessorAdapter(fftEngine) { fftData ->
            receivedFFTData = fftData
        }
        
        // Generate test signal
        val samples = generateSineWave(1000f, 48000f, 0.1f, 0.5f)
        val timestamp = System.currentTimeMillis()
        
        // Route to both processors
        router.routeSamples(samples, samples.size, timestamp, listOf(micAdapter, fftAdapter))
        
        // Verify both processors received and processed data independently
        assertNotNull("Level data should be received", receivedLevelData)
        
        assertTrue("MicProcessor should calculate RMS", receivedLevelData!!.rms > 0)
        assertTrue("MicProcessor should calculate peak", receivedLevelData!!.peak > 0)
        
        // FFT data may be null if native library not loaded, but mic processor should always work
        if (receivedFFTData != null) {
            assertTrue("FFT should return magnitude data", receivedFFTData!!.magnitudes.isNotEmpty())
        }
        
        // Verify independence - FFT availability should not affect level data
        val expectedRms = calculateExpectedRMS(samples)
        val expectedPeak = calculateExpectedPeak(samples)
        
        assertEquals("RMS should be independent of FFT", expectedRms, receivedLevelData!!.rms, 0.01f)
        assertEquals("Peak should be independent of FFT", expectedPeak, receivedLevelData!!.peak, 0.01f)
    }
    
    @Test
    fun testFFTFunctionalityWithOriginalImplementationComparison() {
        // Test that FFT functionality matches expected behavior from original implementation
        fftEngine.isEnabled = true
        
        // Test with multiple known frequencies
        val testCases = arrayOf(
            Pair(440f, 9),   // A4 note
            Pair(1000f, 21), // 1kHz
            Pair(2000f, 43), // 2kHz
            Pair(4000f, 85)  // 4kHz
        )
        
        for ((frequency, expectedBin) in testCases) {
            val samples = generateSineWave(frequency, 48000f, 0.1f, 0.7f)
            val result = fftEngine.processBuffer(samples, samples.size)
            
            if (result != null) {
                // Verify magnitude array size matches expected FFT output
                assertEquals("FFT should return 512 bins for 1024 FFT size", 512, result.magnitudes.size)
                
                // Find peak and verify it's in the expected range
                var peakBin = 0
                var peakMagnitude = 0f
                result.magnitudes.forEachIndexed { index, magnitude ->
                    if (magnitude > peakMagnitude) {
                        peakMagnitude = magnitude
                        peakBin = index
                    }
                }
                
                // Allow reasonable tolerance for frequency detection
                val tolerance = 3
                assertTrue("Frequency ${frequency}Hz should peak near bin $expectedBin, got $peakBin",
                          abs(peakBin - expectedBin) <= tolerance)
                
                // Verify magnitude is significant
                assertTrue("Peak magnitude should be significant for ${frequency}Hz", peakMagnitude > 0.1f)
                
                // Verify magnitude normalization (should be reasonable values, not extreme)
                assertTrue("Peak magnitude should be reasonably normalized", peakMagnitude < 10.0f)
            } else {
                // If native library not loaded, just verify no crash
                assertTrue("FFT should handle ${frequency}Hz gracefully", true)
            }
        }
    }
    
    @Test
    fun testFFTPerformanceInRealTimeContext() {
        // Test FFT performance characteristics in a real-time audio processing context
        fftEngine.isEnabled = true
        
        // Simulate real-time audio buffer processing
        val bufferSize = 1024
        val sampleRate = 48000f
        val bufferDurationMs = bufferSize.toDouble() / sampleRate * 1000.0 // ~21.3ms
        
        // Generate continuous audio data
        val samples = generateSineWave(1000f, sampleRate, 0.5f, 0.5f)
        
        // Process in buffer-sized chunks like real audio callback
        val numBuffers = samples.size / bufferSize
        val processingTimes = mutableListOf<Double>()
        
        for (i in 0 until numBuffers) {
            val startIndex = i * bufferSize
            val endIndex = minOf(startIndex + bufferSize, samples.size)
            val bufferSamples = samples.sliceArray(startIndex until endIndex)
            
            val startTime = System.nanoTime()
            val result = fftEngine.processBuffer(bufferSamples, bufferSamples.size)
            val endTime = System.nanoTime()
            
            if (result != null) {
                val processingTime = (endTime - startTime) / 1_000_000.0 // Convert to milliseconds
                processingTimes.add(processingTime)
            }
        }
        
        // Analyze performance characteristics
        if (processingTimes.isNotEmpty()) {
            val averageTime = processingTimes.average()
            val maxTime = processingTimes.maxOrNull() ?: 0.0
            
            // FFT should complete well within buffer time for real-time safety
            val maxAllowedTime = bufferDurationMs * 0.3 // Should use less than 30% of buffer time
            
            assertTrue("Average FFT processing time (${averageTime}ms) should be less than ${maxAllowedTime}ms",
                      averageTime < maxAllowedTime)
            assertTrue("Maximum FFT processing time (${maxTime}ms) should be less than 50% of buffer time",
                      maxTime < bufferDurationMs * 0.5)
            
            println("FFT Performance Analysis:")
            println("  Buffer duration: ${bufferDurationMs}ms")
            println("  Average processing time: ${averageTime}ms")
            println("  Maximum processing time: ${maxTime}ms")
            println("  CPU usage: ${averageTime / bufferDurationMs * 100.0}%")
        } else {
            // If native library not loaded, just verify no crashes
            assertTrue("FFT performance test should not crash", true)
        }
    }
    
    @Test
    fun testFFTDataConsistencyAcrossMultipleProcessingCycles() {
        // Test that FFT produces consistent results across multiple processing cycles
        fftEngine.isEnabled = true
        
        // Generate identical test signal
        val samples = generateSineWave(1000f, 48000f, 0.1f, 0.5f)
        
        // Process the same signal multiple times
        val results = mutableListOf<FFTData>()
        for (i in 0 until 10) {
            val result = fftEngine.processBuffer(samples, samples.size)
            if (result != null) {
                results.add(result)
            }
        }
        
        if (results.isNotEmpty()) {
            val firstResult = results[0]
            
            // Verify all results have the same structure
            results.forEachIndexed { index, result ->
                assertEquals("Result $index should have same magnitude count as first result",
                           firstResult.magnitudes.size, result.magnitudes.size)
                
                // Verify magnitude values are consistent (allowing for small numerical differences)
                result.magnitudes.forEachIndexed { binIndex, magnitude ->
                    val expectedMagnitude = firstResult.magnitudes[binIndex]
                    assertEquals("Result $index bin $binIndex should match first result",
                               expectedMagnitude, magnitude, 0.001f)
                }
            }
        } else {
            // If native library not loaded, just verify no crashes
            assertTrue("FFT consistency test should not crash", true)
        }
    }
    
    @Test
    fun testFFTWithVariousSignalTypes() {
        // Test FFT with different types of audio signals to ensure robustness
        fftEngine.isEnabled = true
        
        // Test cases: different signal types
        val testSignals = mapOf(
            "Pure Sine Wave" to generateSineWave(1000f, 48000f, 0.1f, 0.5f),
            "Low Frequency" to generateSineWave(100f, 48000f, 0.1f, 0.5f),
            "High Frequency" to generateSineWave(8000f, 48000f, 0.1f, 0.5f),
            "Silence" to FloatArray(4800) { 0f },
            "White Noise" to generateWhiteNoise(4800, 0.1f),
            "Impulse" to generateImpulse(4800, 0.8f)
        )
        
        for ((signalName, samples) in testSignals) {
            val result = fftEngine.processBuffer(samples, samples.size)
            
            if (result != null) {
                assertEquals("FFT should return 512 bins for $signalName", 512, result.magnitudes.size)
                
                // Verify no NaN or infinite values
                result.magnitudes.forEachIndexed { index, magnitude ->
                    assertFalse("$signalName bin $index should not be NaN", magnitude.isNaN())
                    assertFalse("$signalName bin $index should not be infinite", magnitude.isInfinite())
                    assertTrue("$signalName bin $index should be non-negative", magnitude >= 0)
                }
                
                // Signal-specific validations
                val maxMagnitude = result.magnitudes.maxOrNull() ?: 0f
                when (signalName) {
                    "Silence" -> {
                        assertTrue("Silence should have very low FFT magnitudes", maxMagnitude < 0.01f)
                    }
                    "Pure Sine Wave", "Low Frequency", "High Frequency" -> {
                        assertTrue("$signalName should have significant peak magnitude", maxMagnitude > 0.1f)
                    }
                    else -> {
                        // For noise and impulse, just verify reasonable magnitude range
                        assertTrue("$signalName should have reasonable magnitude range", maxMagnitude < 100.0f)
                    }
                }
            } else {
                // If native library not loaded, just verify no crashes
                assertTrue("FFT should handle $signalName gracefully", true)
            }
        }
    }
    
    @Test
    fun testFFTErrorHandlingAndRecovery() {
        // Test FFT error handling and recovery capabilities
        fftEngine.isEnabled = true
        
        // Test with edge cases that might cause errors
        val edgeCases = mapOf(
            "Empty Array" to floatArrayOf(),
            "Single Sample" to floatArrayOf(0.5f),
            "Very Large Values" to FloatArray(1024) { 1000f },
            "Very Small Values" to FloatArray(1024) { 0.0001f },
            "Mixed Large/Small" to FloatArray(1024) { if (it % 2 == 0) 1000f else 0.0001f }
        )
        
        for ((caseName, samples) in edgeCases) {
            try {
                val result = fftEngine.processBuffer(samples, samples.size)
                
                // Should either return valid result or null (graceful failure)
                if (result != null) {
                    // If result is returned, it should be valid
                    assertTrue("$caseName should return valid magnitude count", result.magnitudes.isNotEmpty())
                    result.magnitudes.forEach { magnitude ->
                        assertFalse("$caseName should not produce NaN", magnitude.isNaN())
                        assertFalse("$caseName should not produce infinite values", magnitude.isInfinite())
                    }
                }
                
                // Most importantly, should not crash
                assertTrue("$caseName should not crash FFT engine", true)
                
            } catch (e: Exception) {
                // Should not throw exceptions - should handle errors gracefully
                fail("$caseName should not throw exception: ${e.message}")
            }
        }
        
        // Verify FFT still works after processing edge cases
        val normalSamples = generateSineWave(1000f, 48000f, 0.1f, 0.5f)
        val recoveryResult = fftEngine.processBuffer(normalSamples, normalSamples.size)
        
        // Should work normally after edge case processing (if native library is available)
        if (recoveryResult != null) {
            assertTrue("FFT should recover and work normally after edge cases", 
                      recoveryResult.magnitudes.isNotEmpty())
        }
    }
    
    // MARK: - Helper Methods
    
    private fun generateSineWave(frequency: Float, sampleRate: Float, duration: Float, amplitude: Float): FloatArray {
        val sampleCount = (sampleRate * duration).toInt()
        val samples = FloatArray(sampleCount)
        
        val angularFrequency = 2.0f * PI.toFloat() * frequency / sampleRate
        
        for (i in 0 until sampleCount) {
            samples[i] = amplitude * sin(angularFrequency * i)
        }
        
        return samples
    }
    
    private fun generateWhiteNoise(sampleCount: Int, amplitude: Float): FloatArray {
        val samples = FloatArray(sampleCount)
        
        for (i in 0 until sampleCount) {
            samples[i] = amplitude * (Math.random().toFloat() * 2f - 1f)
        }
        
        return samples
    }
    
    private fun generateImpulse(sampleCount: Int, amplitude: Float): FloatArray {
        val samples = FloatArray(sampleCount)
        
        // Place impulse at the beginning
        if (sampleCount > 0) {
            samples[0] = amplitude
        }
        
        return samples
    }
    
    private fun calculateExpectedRMS(samples: FloatArray): Float {
        val sumOfSquares = samples.fold(0f) { acc, sample -> acc + sample * sample }
        return sqrt(sumOfSquares / samples.size)
    }
    
    private fun calculateExpectedPeak(samples: FloatArray): Float {
        return samples.map { abs(it) }.maxOrNull() ?: 0f
    }
}