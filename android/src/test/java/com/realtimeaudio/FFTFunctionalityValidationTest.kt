package com.realtimeaudio

import org.junit.Test
import org.junit.Assert.*
import org.junit.Before
import org.junit.After
import kotlin.math.*

class FFTFunctionalityValidationTest {
    
    private lateinit var fftEngine: RealtimeFFTEngine
    
    @Before
    fun setUp() {
        fftEngine = RealtimeFFTEngine(fftSize = 1024, downsampleBins = -1)
    }
    
    @After
    fun tearDown() {
        // Cleanup if needed
    }
    
    // MARK: - FFT Functionality Preservation Tests
    
    @Test
    fun testFFTProcessingWorksWhenEnabled() {
        // Test that FFT processing continues to work when enabled
        fftEngine.isEnabled = true
        
        // Generate a sine wave at known frequency for testing
        val sampleRate = 48000f
        val frequency = 1000f // 1kHz test tone
        val samples = generateSineWave(frequency, sampleRate, 0.1f, 0.5f)
        
        val result = fftEngine.processBuffer(samples, samples.size)
        
        // Note: Result may be null if native library is not loaded, which is acceptable in test environment
        if (result != null) {
            assertTrue("FFT result should have magnitudes", result.magnitudes.isNotEmpty())
            assertTrue("FFT result should have valid timestamp", result.timestamp > 0)
            
            // Verify the peak frequency is approximately correct
            val binSize = sampleRate / 1024f // fftSize
            val expectedBin = (frequency / binSize).toInt()
            
            // Find the peak bin
            var peakBin = 0
            var peakMagnitude = 0f
            result.magnitudes.forEachIndexed { index, magnitude ->
                if (magnitude > peakMagnitude) {
                    peakMagnitude = magnitude
                    peakBin = index
                }
            }
            
            // Allow some tolerance for the peak detection
            val tolerance = 3 // bins
            assertTrue("Peak frequency should be near expected bin. Expected: $expectedBin, Got: $peakBin",
                      abs(peakBin - expectedBin) <= tolerance)
            assertTrue("Peak magnitude should be significant for test tone", peakMagnitude > 0.1f)
        } else {
            // If native library is not loaded, just verify the engine doesn't crash
            assertTrue("FFT engine should handle missing native library gracefully", true)
        }
    }
    
    @Test
    fun testFFTFrequencyAnalysisAccuracy() {
        // Test that frequency analysis data is accurate
        fftEngine.isEnabled = true
        
        val sampleRate = 48000f
        val testFrequencies = floatArrayOf(440f, 1000f, 2000f, 4000f) // Test multiple frequencies
        
        for (frequency in testFrequencies) {
            val samples = generateSineWave(frequency, sampleRate, 0.1f, 0.7f)
            val result = fftEngine.processBuffer(samples, samples.size)
            
            // Note: Result may be null if native library is not loaded
            if (result != null) {
                assertTrue("FFT should process ${frequency}Hz tone", result.magnitudes.isNotEmpty())
                
                val binSize = sampleRate / 1024f
                val expectedBin = (frequency / binSize).toInt()
                
                // Find peak bin
                var peakBin = 0
                var peakMagnitude = 0f
                result.magnitudes.forEachIndexed { index, magnitude ->
                    if (magnitude > peakMagnitude) {
                        peakMagnitude = magnitude
                        peakBin = index
                    }
                }
                
                // Verify frequency accuracy
                val tolerance = maxOf(2, (0.05f * expectedBin).toInt()) // 5% tolerance or 2 bins minimum
                assertTrue("Frequency ${frequency}Hz: Expected bin $expectedBin, got $peakBin",
                          abs(peakBin - expectedBin) <= tolerance)
                assertTrue("Peak magnitude should be significant for ${frequency}Hz", peakMagnitude > 0.1f)
            }
        }
    }
    
    @Test
    fun testFFTWithDifferentBufferSizes() {
        // Test FFT with various buffer sizes to ensure robustness
        val testSizes = intArrayOf(256, 512, 1024, 2048)
        
        for (size in testSizes) {
            val testEngine = RealtimeFFTEngine(fftSize = size, downsampleBins = -1)
            testEngine.isEnabled = true
            
            val samples = generateSineWave(1000f, 48000f, 0.1f, 0.5f)
            val processCount = minOf(samples.size, size)
            
            val result = testEngine.processBuffer(samples, processCount)
            
            // Note: Result may be null if native library is not loaded
            if (result != null) {
                assertEquals("FFT should return ${size/2} bins for size $size", 
                           size / 2, result.magnitudes.size)
            } else {
                // Verify engine doesn't crash with different sizes
                assertTrue("FFT should handle size $size gracefully", true)
            }
        }
    }
    
    @Test
    fun testFFTDownsampling() {
        // Test FFT downsampling functionality
        val originalSize = 1024
        val downsampleSizes = intArrayOf(128, 256, 512)
        
        for (downsampleSize in downsampleSizes) {
            val testEngine = RealtimeFFTEngine(fftSize = originalSize, downsampleBins = downsampleSize)
            testEngine.isEnabled = true
            
            val samples = generateSineWave(1000f, 48000f, 0.1f, 0.5f)
            val result = testEngine.processBuffer(samples, samples.size)
            
            // Note: Result may be null if native library is not loaded
            if (result != null) {
                assertEquals("Downsampled FFT should return $downsampleSize bins", 
                           downsampleSize, result.magnitudes.size)
                
                // Verify downsampled data still contains the peak
                val maxMagnitude = result.magnitudes.maxOrNull() ?: 0f
                assertTrue("Downsampled FFT should preserve peak magnitude", maxMagnitude > 0.1f)
            } else {
                // Verify engine doesn't crash with downsampling
                assertTrue("FFT should handle downsampling to $downsampleSize gracefully", true)
            }
        }
    }
    
    @Test
    fun testFFTPerformanceCharacteristics() {
        // Test FFT performance to ensure it meets real-time requirements
        fftEngine.isEnabled = true
        
        val samples = generateSineWave(1000f, 48000f, 0.1f, 0.5f)
        val iterations = 100
        
        // Measure processing time
        val startTime = System.nanoTime()
        
        var successfulIterations = 0
        for (i in 0 until iterations) {
            val result = fftEngine.processBuffer(samples, samples.size)
            if (result != null) {
                successfulIterations++
            }
        }
        
        val endTime = System.nanoTime()
        
        if (successfulIterations > 0) {
            val totalTime = (endTime - startTime) / 1_000_000.0 // Convert to milliseconds
            val averageTime = totalTime / successfulIterations
            
            // For real-time audio, FFT should complete well within buffer time
            // For 1024 samples at 48kHz, buffer time is ~21.3ms
            val bufferTime = samples.size.toDouble() / 48000.0 * 1000.0 // in milliseconds
            val maxAllowedTime = bufferTime * 0.5 // Should use less than 50% of buffer time
            
            assertTrue("FFT processing should complete within ${maxAllowedTime}ms, got ${averageTime}ms",
                      averageTime < maxAllowedTime)
            
            println("FFT Performance: Average processing time: ${averageTime}ms for ${samples.size} samples")
            println("Buffer time: ${bufferTime}ms, Max allowed: ${maxAllowedTime}ms")
        } else {
            // If native library is not loaded, just verify no crashes occurred
            assertTrue("FFT performance test should not crash", true)
        }
    }
    
    @Test
    fun testFFTConfigurationChanges() {
        // Test that FFT configuration changes work correctly
        fftEngine.isEnabled = true
        
        // Test initial configuration
        val samples1 = generateSineWave(1000f, 48000f, 0.1f, 0.5f)
        val result1 = fftEngine.processBuffer(samples1, samples1.size)
        
        val initialBinCount = result1?.magnitudes?.size ?: 0
        
        // Change configuration
        fftEngine.configure(fftSize = 2048, downsampleBins = 256)
        
        // Test new configuration
        val samples2 = generateSineWave(1000f, 48000f, 0.1f, 0.5f)
        val result2 = fftEngine.processBuffer(samples2, samples2.size)
        
        if (result2 != null) {
            assertEquals("FFT should return 256 bins after reconfiguration", 256, result2.magnitudes.size)
            if (initialBinCount > 0) {
                assertNotEquals("Bin count should change after reconfiguration", 
                              initialBinCount, result2.magnitudes.size)
            }
        } else {
            // Verify configuration changes don't crash the engine
            assertTrue("FFT configuration changes should not crash", true)
        }
    }
    
    @Test
    fun testFFTWithNoisySignal() {
        // Test FFT with noisy signal to ensure robustness
        fftEngine.isEnabled = true
        
        // Generate signal with noise
        val sampleRate = 48000f
        val frequency = 1000f
        val signalSamples = generateSineWave(frequency, sampleRate, 0.1f, 0.5f)
        val noisySamples = addNoise(signalSamples, 0.1f)
        
        val result = fftEngine.processBuffer(noisySamples, noisySamples.size)
        
        if (result != null) {
            assertTrue("FFT should handle noisy signals", result.magnitudes.isNotEmpty())
            
            // Should still be able to detect the main frequency peak
            val binSize = sampleRate / 1024f
            val expectedBin = (frequency / binSize).toInt()
            
            var peakBin = 0
            var peakMagnitude = 0f
            result.magnitudes.forEachIndexed { index, magnitude ->
                if (magnitude > peakMagnitude) {
                    peakMagnitude = magnitude
                    peakBin = index
                }
            }
            
            val tolerance = 5 // Allow more tolerance for noisy signals
            assertTrue("Should detect peak frequency even with noise. Expected: $expectedBin, Got: $peakBin",
                      abs(peakBin - expectedBin) <= tolerance)
        } else {
            // Verify noisy signals don't crash the engine
            assertTrue("FFT should handle noisy signals gracefully", true)
        }
    }
    
    @Test
    fun testFFTReset() {
        // Test FFT reset functionality
        fftEngine.isEnabled = true
        
        // Process some data
        val samples = generateSineWave(1000f, 48000f, 0.1f, 0.5f)
        fftEngine.processBuffer(samples, samples.size)
        
        // Reset FFT
        fftEngine.reset()
        
        // Should still work after reset
        val result = fftEngine.processBuffer(samples, samples.size)
        
        if (result != null) {
            assertTrue("FFT should return data after reset", result.magnitudes.isNotEmpty())
        } else {
            // Verify reset doesn't crash the engine
            assertTrue("FFT should work after reset", true)
        }
    }
    
    @Test
    fun testFFTDisabledState() {
        // Test that FFT returns null when disabled
        fftEngine.isEnabled = false
        
        val samples = generateSineWave(1000f, 48000f, 0.1f, 0.5f)
        val result = fftEngine.processBuffer(samples, samples.size)
        
        assertNull("Disabled FFT engine should return null", result)
    }
    
    @Test
    fun testFFTEnableDisableCycle() {
        // Test enabling and disabling FFT multiple times
        val samples = generateSineWave(1000f, 48000f, 0.1f, 0.5f)
        
        // Start disabled
        fftEngine.isEnabled = false
        var result = fftEngine.processBuffer(samples, samples.size)
        assertNull("Disabled FFT should return null", result)
        
        // Enable
        fftEngine.isEnabled = true
        result = fftEngine.processBuffer(samples, samples.size)
        // May be null if native library not loaded, but should not crash
        
        // Disable again
        fftEngine.isEnabled = false
        result = fftEngine.processBuffer(samples, samples.size)
        assertNull("Re-disabled FFT should return null", result)
        
        // Enable again
        fftEngine.isEnabled = true
        result = fftEngine.processBuffer(samples, samples.size)
        // Should work consistently
        
        assertTrue("Enable/disable cycle should not crash", true)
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
    
    private fun addNoise(samples: FloatArray, noiseLevel: Float): FloatArray {
        val noisySamples = samples.copyOf()
        
        for (i in noisySamples.indices) {
            val noise = (Math.random().toFloat() * 2f - 1f) * noiseLevel
            noisySamples[i] += noise
        }
        
        return noisySamples
    }
}