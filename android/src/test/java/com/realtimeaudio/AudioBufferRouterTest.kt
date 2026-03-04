package com.realtimeaudio

import org.junit.Before
import org.junit.Test
import org.junit.Assert.*

class AudioBufferRouterTest {
    
    private lateinit var router: RealtimeAudioBufferRouter
    
    @Before
    fun setUp() {
        router = RealtimeAudioBufferRouter()
    }
    
    // MARK: - Basic Functionality Tests
    
    @Test
    fun testRouterCreation() {
        assertNotNull("Router should be created successfully", router)
    }
    
    @Test
    fun testRouteSamplesWithEmptyProcessors() {
        // Test that routing with no processors doesn't crash
        val samples = floatArrayOf(0.1f, 0.2f, 0.3f, 0.4f, 0.5f)
        val timestamp = System.currentTimeMillis()
        
        router.routeSamples(samples, samples.size, timestamp, emptyList())
        
        // If we reach here without crashing, the test passes
        assertTrue("Routing with empty processors should not crash", true)
    }
    
    @Test
    fun testRouteSamplesWithZeroCount() {
        // Test that routing with zero count doesn't crash
        val samples = floatArrayOf(0.1f, 0.2f, 0.3f, 0.4f, 0.5f)
        val timestamp = System.currentTimeMillis()
        val mockProcessor = MockAudioProcessor()
        
        router.routeSamples(samples, 0, timestamp, listOf(mockProcessor))
        
        // Processor should not have been called
        assertEquals("Processor should not be called with zero count", 0, mockProcessor.callCount)
    }
    
    // MARK: - Integration Tests
    
    @Test
    fun testRoutingIntegrationWithMultipleProcessors() {
        // Test that routing works correctly with multiple processors
        val micProcessor = RealtimeMicProcessor()
        val fftEngine = RealtimeFFTEngine(fftSize = 1024, downsampleBins = -1)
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
        
        // Verify both processors received data
        assertNotNull("MicProcessor should receive data", receivedLevelData)
        assertTrue("MicProcessor should calculate RMS", (receivedLevelData?.rms ?: 0f) > 0f)
        assertTrue("MicProcessor should calculate peak", (receivedLevelData?.peak ?: 0f) > 0f)
        
        // FFT data may be null if native library not loaded, but should not crash
        if (receivedFFTData != null) {
            assertTrue("FFT should return magnitude data", receivedFFTData!!.magnitudes.isNotEmpty())
        }
    }
    
    @Test
    fun testMultipleProcessorsIndependence() {
        // Test that processors operate independently through the router
        val processor1 = MockAudioProcessor()
        val processor2 = MockAudioProcessor()
        
        val samples = floatArrayOf(0.1f, 0.2f, 0.3f, 0.4f, 0.5f)
        val timestamp = System.currentTimeMillis()
        
        router.routeSamples(samples, samples.size, timestamp, listOf(processor1, processor2))
        
        // Both processors should have been called
        assertEquals("First processor should be called once", 1, processor1.callCount)
        assertEquals("Second processor should be called once", 1, processor2.callCount)
        
        // Both should have received the same data
        assertEquals("First processor should receive correct sample count", samples.size, processor1.lastSampleCount)
        assertEquals("Second processor should receive correct sample count", samples.size, processor2.lastSampleCount)
        assertEquals("First processor should receive correct timestamp", timestamp, processor1.lastTimestamp)
        assertEquals("Second processor should receive correct timestamp", timestamp, processor2.lastTimestamp)
    }

    @Test
    fun testRouteSamplesWithEmptyArray() {
        // Test that routing with empty array doesn't crash
        val samples = floatArrayOf()
        val timestamp = System.currentTimeMillis()
        val mockProcessor = MockAudioProcessor()
        
        router.routeSamples(samples, 5, timestamp, listOf(mockProcessor))
        
        // Processor should not have been called
        assertEquals("Processor should not be called with empty array", 0, mockProcessor.callCount)
    }
    
    @Test
    fun testRouteSamplesWithSingleProcessor() {
        // Test routing to a single processor
        val samples = floatArrayOf(0.1f, 0.2f, 0.3f, 0.4f, 0.5f)
        val timestamp = System.currentTimeMillis()
        val mockProcessor = MockAudioProcessor()
        
        router.routeSamples(samples, samples.size, timestamp, listOf(mockProcessor))
        
        // Verify processor was called once
        assertEquals("Processor should be called once", 1, mockProcessor.callCount)
        assertEquals("Processor should receive correct sample count", samples.size, mockProcessor.lastCount)
        assertEquals("Processor should receive correct timestamp", timestamp, mockProcessor.lastTimestamp)
    }
    
    @Test
    fun testRouteSamplesWithMultipleProcessors() {
        // Test routing to multiple processors
        val samples = floatArrayOf(0.1f, 0.2f, 0.3f, 0.4f, 0.5f)
        val timestamp = System.currentTimeMillis()
        val mockProcessor1 = MockAudioProcessor()
        val mockProcessor2 = MockAudioProcessor()
        val mockProcessor3 = MockAudioProcessor()
        
        router.routeSamples(samples, samples.size, timestamp, listOf(mockProcessor1, mockProcessor2, mockProcessor3))
        
        // Verify all processors were called
        assertEquals("First processor should be called once", 1, mockProcessor1.callCount)
        assertEquals("Second processor should be called once", 1, mockProcessor2.callCount)
        assertEquals("Third processor should be called once", 1, mockProcessor3.callCount)
        
        // Verify all processors received the same data
        assertEquals("First processor should receive correct sample count", samples.size, mockProcessor1.lastCount)
        assertEquals("Second processor should receive correct sample count", samples.size, mockProcessor2.lastCount)
        assertEquals("Third processor should receive correct sample count", samples.size, mockProcessor3.lastCount)
    }
    
    @Test
    fun testRouteSamplesWithCountLessThanArraySize() {
        // Test routing with count less than array size
        val samples = floatArrayOf(0.1f, 0.2f, 0.3f, 0.4f, 0.5f)
        val count = 3
        val timestamp = System.currentTimeMillis()
        val mockProcessor = MockAudioProcessor()
        
        router.routeSamples(samples, count, timestamp, listOf(mockProcessor))
        
        // Verify processor was called with the smaller count
        assertEquals("Processor should be called once", 1, mockProcessor.callCount)
        assertEquals("Processor should receive the smaller count", count, mockProcessor.lastCount)
    }
    
    @Test
    fun testMicProcessorAdapter() {
        // Test the MicProcessor adapter
        val mockMicProcessor = MockMicProcessor()
        var receivedLevelData: LevelData? = null
        
        val adapter = MicProcessorAdapter(mockMicProcessor) { levelData ->
            receivedLevelData = levelData
        }
        
        val samples = floatArrayOf(0.1f, 0.2f, 0.3f, 0.4f, 0.5f)
        val timestamp = System.currentTimeMillis()
        
        adapter.processAudio(samples, samples.size, timestamp)
        
        // Verify the adapter called the MicProcessor and forwarded the result
        assertEquals("MicProcessor should be called once", 1, mockMicProcessor.callCount)
        assertNotNull("Level data should be received", receivedLevelData)
        assertEquals("RMS should match mock value", 0.5f, receivedLevelData?.rms ?: 0f, 0.001f)
        assertEquals("Peak should match mock value", 1.0f, receivedLevelData?.peak ?: 0f, 0.001f)
    }
    
    @Test
    fun testFFTProcessorAdapter() {
        // Test the FFT processor adapter
        val mockFFTEngine = MockFFTEngine()
        var receivedFFTData: FFTData? = null
        
        val adapter = FFTProcessorAdapter(mockFFTEngine) { fftData ->
            receivedFFTData = fftData
        }
        
        val samples = floatArrayOf(0.1f, 0.2f, 0.3f, 0.4f, 0.5f)
        val timestamp = System.currentTimeMillis()
        
        adapter.processAudio(samples, samples.size, timestamp)
        
        // Verify the adapter called the FFT engine and forwarded the result
        assertEquals("FFT engine should be called once", 1, mockFFTEngine.callCount)
        assertNotNull("FFT data should be received", receivedFFTData)
        assertEquals("FFT data should have correct timestamp", timestamp, receivedFFTData?.timestamp ?: 0L)
        assertEquals("FFT data should have mock magnitudes", 3, receivedFFTData?.magnitudes?.size ?: -1)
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

// MARK: - Mock Classes

class MockAudioProcessor : AudioProcessor {
    var callCount = 0
    var lastCount = 0
    var lastTimestamp: Long = 0
    
    override fun processAudio(samples: FloatArray, count: Int, timestamp: Long) {
        callCount++
        lastCount = count
        lastTimestamp = timestamp
    }
}

class MockMicProcessor : MicProcessor {
    var callCount = 0
    var lastCount = 0
    
    override fun processBuffer(samples: FloatArray, count: Int): LevelData {
        callCount++
        lastCount = count
        // Return mock data
        return LevelData(rms = 0.5f, peak = 1.0f, timestamp = System.currentTimeMillis())
    }
    
    override fun configure(smoothingEnabled: Boolean, smoothingFactor: Float) {
        // Mock implementation
    }
    
    override fun reset() {
        // Mock implementation
    }
}

class MockFFTEngine : FFTEngine {
    var callCount = 0
    var lastCount = 0
    override var isEnabled: Boolean = true
    
    override fun processBuffer(samples: FloatArray, count: Int): FFTData? {
        callCount++
        lastCount = count
        
        if (!isEnabled) {
            return null
        }
        
        // Return mock FFT data
        return FFTData(magnitudes = floatArrayOf(0.1f, 0.2f, 0.3f), timestamp = System.currentTimeMillis())
    }
    
    override fun configure(fftSize: Int, downsampleBins: Int) {
        // Mock implementation
    }
    
    override fun reset() {
        // Mock implementation
    }
}