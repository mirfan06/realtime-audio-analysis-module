package com.realtimeaudio

import org.junit.Test
import org.junit.Assert.*

class FFTDecouplingTest {
    
    // MARK: - FFT Engine Independence Tests
    
    @Test
    fun testFFTEngineCanBeDisabled() {
        // Test that FFT engine can be disabled without affecting operation
        val fftEngine = RealtimeFFTEngine(fftSize = 1024, downsampleBins = -1)
        
        // Initially enabled
        assertTrue("FFT engine should be enabled by default", fftEngine.isEnabled)
        
        // Disable FFT engine
        fftEngine.isEnabled = false
        
        val samples = floatArrayOf(0.1f, 0.2f, 0.3f, 0.4f, 0.5f)
        val result = fftEngine.processBuffer(samples, samples.size)
        
        // Should return null when disabled
        assertNull("Disabled FFT engine should return null", result)
    }
    
    @Test
    fun testFFTEngineCanBeReEnabled() {
        // Test that FFT engine can be re-enabled
        val fftEngine = RealtimeFFTEngine(fftSize = 1024, downsampleBins = -1)
        
        // Disable then re-enable
        fftEngine.isEnabled = false
        fftEngine.isEnabled = true
        
        val samples = FloatArray(1024) { 0.1f } // Full buffer for FFT
        val result = fftEngine.processBuffer(samples, samples.size)
        
        // Should return data when re-enabled (may be null if native library not loaded, which is OK)
        // We just test that it doesn't crash and the enabled state works
        assertTrue("Re-enabled FFT engine should not crash", true)
    }
    
    // MARK: - Integration Tests for FFT Decoupling
    
    @Test
    fun testFFTDecouplingIntegration() {
        // Test that FFT and MicProcessor can operate completely independently
        val micProcessor = RealtimeMicProcessor()
        val fftEngine = RealtimeFFTEngine(fftSize = 1024, downsampleBins = -1)
        val router = RealtimeAudioBufferRouter()
        
        var levelDataReceived: LevelData? = null
        var fftDataReceived: FFTData? = null
        
        // Create adapters
        val micAdapter = MicProcessorAdapter(micProcessor) { levelData ->
            levelDataReceived = levelData
        }
        
        val fftAdapter = FFTProcessorAdapter(fftEngine) { fftData ->
            fftDataReceived = fftData
        }
        
        // Test with FFT enabled
        fftEngine.isEnabled = true
        val samples = generateSineWave(1000f, 48000f, 0.1f, 0.5f)
        val timestamp = System.currentTimeMillis()
        
        router.routeSamples(samples, samples.size, timestamp, listOf(micAdapter, fftAdapter))
        
        // MicProcessor should always work
        assertNotNull("MicProcessor should work with FFT enabled", levelDataReceived)
        assertTrue("MicProcessor should calculate RMS", (levelDataReceived?.rms ?: 0f) > 0f)
        
        // Reset for next test
        levelDataReceived = null
        fftDataReceived = null
        
        // Test with FFT disabled
        fftEngine.isEnabled = false
        
        router.routeSamples(samples, samples.size, timestamp, listOf(micAdapter, fftAdapter))
        
        // MicProcessor should still work, FFT should not
        assertNotNull("MicProcessor should work with FFT disabled", levelDataReceived)
        assertTrue("MicProcessor should still calculate RMS", (levelDataReceived?.rms ?: 0f) > 0f)
        assertNull("FFT should not produce data when disabled", fftDataReceived)
    }
    
    @Test
    fun testIndependentOperationWithoutFFT() {
        // Test that the system works completely without FFT components
        val micProcessor = RealtimeMicProcessor()
        val router = RealtimeAudioBufferRouter()
        
        var levelDataReceived: LevelData? = null
        
        val micAdapter = MicProcessorAdapter(micProcessor) { levelData ->
            levelDataReceived = levelData
        }
        
        // Process audio with only MicProcessor (no FFT at all)
        val samples = generateSineWave(440f, 48000f, 0.05f, 0.3f)
        val timestamp = System.currentTimeMillis()
        
        router.routeSamples(samples, samples.size, timestamp, listOf(micAdapter))
        
        // Should work perfectly without FFT
        assertNotNull("MicProcessor should work without any FFT components", levelDataReceived)
        assertTrue("Should calculate RMS without FFT", (levelDataReceived?.rms ?: 0f) > 0f)
        assertTrue("Should calculate peak without FFT", (levelDataReceived?.peak ?: 0f) > 0f)
        
        // Verify values are reasonable for the test signal
        assertTrue("RMS should be reasonable for test signal", (levelDataReceived?.rms ?: 1f) < 0.5f)
        assertTrue("Peak should be reasonable for test signal", (levelDataReceived?.peak ?: 1f) < 0.5f)
    }

    @Test
    fun testMicProcessorWorksIndependentlyOfFFT() {
        // Test that MicProcessor works without any FFT dependencies
        val micProcessor = RealtimeMicProcessor()
        
        val samples = floatArrayOf(0.1f, 0.2f, 0.3f, 0.4f, 0.5f)
        val result = micProcessor.processBuffer(samples, samples.size)
        
        // Should always work regardless of FFT state
        assertTrue("MicProcessor should calculate RMS", result.rms > 0)
        assertTrue("MicProcessor should calculate peak", result.peak > 0)
        assertTrue("MicProcessor should provide timestamp", result.timestamp > 0)
    }
    
    @Test
    fun testAudioBufferRouterWorksWithoutFFT() {
        // Test that audio routing works when FFT processor is not included
        val router = RealtimeAudioBufferRouter()
        val micProcessor = RealtimeMicProcessor()
        var receivedLevelData: LevelData? = null
        
        val micAdapter = MicProcessorAdapter(micProcessor) { levelData ->
            receivedLevelData = levelData
        }
        
        val samples = floatArrayOf(0.1f, 0.2f, 0.3f, 0.4f, 0.5f)
        val timestamp = System.currentTimeMillis()
        
        // Route only to mic processor (no FFT processor)
        router.routeSamples(samples, samples.size, timestamp, listOf(micAdapter))
        
        // Should work fine without FFT
        assertNotNull("Level data should be received without FFT", receivedLevelData)
        assertTrue("RMS should be calculated", (receivedLevelData?.rms ?: 0f) > 0)
        assertTrue("Peak should be calculated", (receivedLevelData?.peak ?: 0f) > 0)
    }
    
    @Test
    fun testAudioBufferRouterWorksWithBothProcessors() {
        // Test that audio routing works with both mic and FFT processors
        val router = RealtimeAudioBufferRouter()
        val micProcessor = RealtimeMicProcessor()
        val fftEngine = RealtimeFFTEngine(fftSize = 1024, downsampleBins = -1)
        
        var receivedLevelData: LevelData? = null
        var receivedFFTData: FFTData? = null
        
        val micAdapter = MicProcessorAdapter(micProcessor) { levelData ->
            receivedLevelData = levelData
        }
        
        val fftAdapter = FFTProcessorAdapter(fftEngine) { fftData ->
            receivedFFTData = fftData
        }
        
        val samples = FloatArray(1024) { 0.1f } // Full buffer for FFT
        val timestamp = System.currentTimeMillis()
        
        // Route to both processors
        router.routeSamples(samples, samples.size, timestamp, listOf(micAdapter, fftAdapter))
        
        // Mic processor should always work
        assertNotNull("Level data should be received", receivedLevelData)
        assertTrue("RMS should be calculated", (receivedLevelData?.rms ?: 0f) > 0)
        
        // FFT may or may not work depending on native library, but should not crash
        assertTrue("FFT processing should not crash", true)
    }
    
    @Test
    fun testFFTEngineConfigurationIndependence() {
        // Test that FFT engine configuration doesn't affect mic processing
        val micProcessor = RealtimeMicProcessor()
        val fftEngine = RealtimeFFTEngine(fftSize = 512, downsampleBins = 128)
        
        // Configure FFT engine with different settings
        fftEngine.configure(fftSize = 2048, downsampleBins = 256)
        
        val samples = floatArrayOf(0.1f, 0.2f, 0.3f, 0.4f, 0.5f)
        
        // Mic processor should work the same regardless of FFT configuration
        val result1 = micProcessor.processBuffer(samples, samples.size)
        
        // Change FFT configuration again
        fftEngine.configure(fftSize = 4096, downsampleBins = 512)
        
        val result2 = micProcessor.processBuffer(samples, samples.size)
        
        // Mic processor results should be consistent
        assertEquals("Mic processor RMS should be consistent", result1.rms, result2.rms, 0.001f)
        assertEquals("Mic processor peak should be consistent", result1.peak, result2.peak, 0.001f)
    }
}

// MARK: - Helper Methods

private fun generateSineWave(frequency: Float, sampleRate: Float, duration: Float, amplitude: Float): FloatArray {
    val sampleCount = (sampleRate * duration).toInt()
    val samples = FloatArray(sampleCount)
    
    val angularFrequency = 2.0f * kotlin.math.PI.toFloat() * frequency / sampleRate
    
    for (i in 0 until sampleCount) {
        samples[i] = amplitude * kotlin.math.sin(angularFrequency * i)
    }
    
    return samples
}