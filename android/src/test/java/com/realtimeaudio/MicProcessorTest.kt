package com.realtimeaudio

import org.junit.Test
import org.junit.Before
import org.junit.Assert.*
import kotlin.math.abs

class MicProcessorTest {
    
    private lateinit var micProcessor: RealtimeMicProcessor
    
    @Before
    fun setUp() {
        micProcessor = RealtimeMicProcessor()
    }
    
    @Test
    fun testProcessBufferWithValidInput() {
        // Create test audio samples
        val samples = floatArrayOf(0.1f, 0.2f, -0.1f, -0.2f, 0.3f, -0.3f)
        
        val result = micProcessor.processBuffer(samples, samples.size)
        
        // Verify result is valid
        assertTrue("RMS should be greater than 0 for non-zero input", result.rms > 0.0f)
        assertTrue("Peak should be greater than 0 for non-zero input", result.peak > 0.0f)
        assertTrue("Timestamp should be valid", result.timestamp > 0)
        
        // Peak should be the maximum absolute value
        assertEquals("Peak should match maximum absolute value", 0.3f, result.peak, 0.001f)
    }
    
    @Test
    fun testProcessBufferWithZeroInput() {
        // Create silent audio samples
        val samples = floatArrayOf(0.0f, 0.0f, 0.0f, 0.0f)
        
        val result = micProcessor.processBuffer(samples, samples.size)
        
        // Verify result for silence
        assertEquals("RMS should be 0 for silent input", 0.0f, result.rms, 0.001f)
        assertEquals("Peak should be 0 for silent input", 0.0f, result.peak, 0.001f)
    }
    
    // MARK: - Compatibility Tests (Requirements 8.1, 8.2, 8.3)
    
    @Test
    fun testRMSCompatibilityWithOriginal() {
        // Test that RMS values match expected calculations from original implementation
        val testCases = arrayOf(
            Pair(floatArrayOf(0.5f, 0.5f, 0.5f, 0.5f), 0.5f), // Constant signal
            Pair(floatArrayOf(1.0f, -1.0f, 1.0f, -1.0f), 1.0f), // Alternating signal
            Pair(floatArrayOf(0.1f, 0.2f, 0.3f, 0.4f), kotlin.math.sqrt(0.3/4).toFloat()), // Increasing signal
            Pair(floatArrayOf(0.0f, 0.0f, 0.0f, 0.0f), 0.0f) // Silence
        )
        
        for ((samples, expectedRms) in testCases) {
            val result = micProcessor.processBuffer(samples, samples.size)
            
            assertEquals("RMS should match original implementation for samples: ${samples.contentToString()}", 
                        expectedRms, result.rms, 0.001f)
        }
    }
    
    @Test
    fun testPeakCompatibilityWithOriginal() {
        // Test that peak values match expected calculations from original implementation
        val testCases = arrayOf(
            Pair(floatArrayOf(0.5f, -0.3f, 0.7f, -0.2f), 0.7f), // Mixed positive/negative
            Pair(floatArrayOf(-0.8f, -0.1f, -0.5f, -0.3f), 0.8f), // All negative
            Pair(floatArrayOf(0.1f, 0.2f, 0.3f, 0.4f), 0.4f), // Increasing
            Pair(floatArrayOf(0.0f, 0.0f, 0.0f, 0.0f), 0.0f) // Silence
        )
        
        for ((samples, expectedPeak) in testCases) {
            val result = micProcessor.processBuffer(samples, samples.size)
            
            assertEquals("Peak should match original implementation for samples: ${samples.contentToString()}", 
                        expectedPeak, result.peak, 0.001f)
        }
    }
    
    @Test
    fun testSmoothingCompatibilityWithOriginal() {
        // Test that smoothing behavior matches original implementation
        micProcessor.configure(true, 0.1f)
        
        val samples = floatArrayOf(0.5f, 0.5f, 0.5f, 0.5f)
        
        // Process multiple times to test smoothing convergence
        val results = mutableListOf<LevelData>()
        repeat(10) {
            val result = micProcessor.processBuffer(samples, samples.size)
            results.add(result)
        }
        
        // Verify smoothing behavior matches expected exponential smoothing
        assertTrue("Should have multiple results for smoothing test", results.size >= 2)
        
        // First result should be different from raw calculation due to smoothing
        val rawRms = 0.5f // Expected RMS for constant 0.5 signal
        assertNotEquals("First smoothed result should differ from raw RMS", 
                       rawRms, results[0].rms, 0.001f)
        
        // Results should converge towards the target value
        val lastResult = results.last()
        assertTrue("Smoothed RMS should converge towards target value", 
                  abs(lastResult.rms - rawRms) < 0.1f)
    }
    
    @Test
    fun testErrorHandlingCompatibilityWithOriginal() {
        // Test that error handling matches original implementation behavior
        
        // Test with empty array
        val emptyResult = micProcessor.processBuffer(floatArrayOf(), 0)
        assertEquals("Should handle empty array gracefully", 0.0f, emptyResult.rms, 0.001f)
        assertEquals("Should handle empty array gracefully", 0.0f, emptyResult.peak, 0.001f)
        
        // Test with zero count but non-empty array
        val samples = floatArrayOf(0.1f, 0.2f, 0.3f)
        val zeroCountResult = micProcessor.processBuffer(samples, 0)
        assertEquals("Should handle zero count gracefully", 0.0f, zeroCountResult.rms, 0.001f)
        assertEquals("Should handle zero count gracefully", 0.0f, zeroCountResult.peak, 0.001f)
        
        // Test with very large values (should not crash or produce invalid results)
        val largeSamples = floatArrayOf(1000.0f, -1000.0f, 2000.0f, -2000.0f)
        val largeResult = micProcessor.processBuffer(largeSamples, largeSamples.size)
        assertFalse("Should not produce NaN for large values", largeResult.rms.isNaN())
        assertFalse("Should not produce NaN for large values", largeResult.peak.isNaN())
        assertFalse("Should not produce infinite values", largeResult.rms.isInfinite())
        assertFalse("Should not produce infinite values", largeResult.peak.isInfinite())
    }
    
    @Test
    fun testIntegrationWithSmoother() {
        // Test integration between MicProcessor and LevelSmoother
        val levelSmoother = LevelSmoother()
        levelSmoother.configure(true, 0.2f)
        
        val samples = floatArrayOf(0.3f, 0.4f, 0.5f, 0.6f)
        
        // Process audio and apply smoothing
        val levelData = micProcessor.processBuffer(samples, samples.size)
        val smoothedData = levelSmoother.smooth(levelData.rms, levelData.peak)
        
        // Verify integration works correctly
        assertTrue("Smoothed RMS should be valid", smoothedData.first > 0.0f)
        assertTrue("Smoothed peak should be valid", smoothedData.second > 0.0f)
        
        // Smoothed values should be different from original (unless this is first call)
        // This tests that the integration is working
        assertTrue("Integration should produce valid smoothed values", 
                  smoothedData.first > 0 && smoothedData.second > 0)
    }

    @Test
    fun testProcessBufferWithEmptyInput() {
        val samples = floatArrayOf()
        
        val result = micProcessor.processBuffer(samples, 0)
        
        // Should handle empty input gracefully
        assertEquals("RMS should be 0 for empty input", 0.0f, result.rms, 0.001f)
        assertEquals("Peak should be 0 for empty input", 0.0f, result.peak, 0.001f)
    }
    
    @Test
    fun testSmoothingConfiguration() {
        // Configure smoothing
        micProcessor.configure(smoothingEnabled = true, smoothingFactor = 0.5f)
        
        // Process same input twice to test smoothing
        val samples = floatArrayOf(1.0f, 0.0f, -1.0f, 0.0f)
        
        val result1 = micProcessor.processBuffer(samples, samples.size)
        val result2 = micProcessor.processBuffer(samples, samples.size)
        
        // With smoothing, results should be valid
        assertTrue("First RMS should be greater than 0", result1.rms > 0.0f)
        assertTrue("Second RMS should be greater than 0", result2.rms > 0.0f)
    }
    
    @Test
    fun testReset() {
        // Configure smoothing and process some data
        micProcessor.configure(smoothingEnabled = true, smoothingFactor = 0.5f)
        
        val samples = floatArrayOf(1.0f, -1.0f, 1.0f, -1.0f)
        micProcessor.processBuffer(samples, samples.size)
        
        // Reset and process silence
        micProcessor.reset()
        
        val silentSamples = floatArrayOf(0.0f, 0.0f, 0.0f, 0.0f)
        val result = micProcessor.processBuffer(silentSamples, silentSamples.size)
        
        // After reset, silent input should produce zero output
        assertEquals("RMS should be 0 after reset with silent input", 0.0f, result.rms, 0.001f)
        assertEquals("Peak should be 0 after reset with silent input", 0.0f, result.peak, 0.001f)
    }
    
    @Test
    fun testSmoothingFactorClamping() {
        // Test that smoothing factor is clamped to valid range
        micProcessor.configure(smoothingEnabled = true, smoothingFactor = -0.5f)
        
        val samples = floatArrayOf(1.0f, -1.0f)
        val result = micProcessor.processBuffer(samples, samples.size)
        
        // Should not crash with invalid smoothing factor
        assertTrue("Should handle invalid smoothing factor gracefully", result.rms >= 0.0f)
        
        // Test upper bound
        micProcessor.configure(smoothingEnabled = true, smoothingFactor = 1.5f)
        val result2 = micProcessor.processBuffer(samples, samples.size)
        
        assertTrue("Should handle invalid smoothing factor gracefully", result2.rms >= 0.0f)
    }
    
    // MARK: - Testing and Validation Interface Tests
    
    @Test
    fun testProcessTestBuffer() {
        // Requirement 6.1, 6.4: Clean interface for test audio data injection
        val testSamples = floatArrayOf(0.5f, -0.5f, 0.8f, -0.3f)
        
        val result = micProcessor.processTestBuffer(testSamples)
        
        assertTrue("RMS should be greater than 0 for test input", result.rms > 0.0f)
        assertEquals("Peak should match maximum absolute value", 0.8f, result.peak, 0.001f)
        assertTrue("Timestamp should be valid", result.timestamp > 0)
    }
    
    @Test
    fun testProcessLevelSequence() {
        // Requirement 6.3: Testable smoothing engine with synthetic sequences
        micProcessor.configure(smoothingEnabled = true, smoothingFactor = 0.3f)
        
        val rmsSequence = floatArrayOf(0.1f, 0.2f, 0.3f, 0.4f)
        val peakSequence = floatArrayOf(0.2f, 0.4f, 0.6f, 0.8f)
        
        val results = micProcessor.processLevelSequence(rmsSequence, peakSequence)
        
        assertEquals("Should return same number of results as input", 4, results.size)
        
        // First result should be close to input (no previous smoothing)
        assertEquals("First RMS should be close to input", 0.1f, results[0].rms, 0.05f)
        assertEquals("First peak should be close to input", 0.2f, results[0].peak, 0.05f)
        
        // Later results should show smoothing effect
        assertTrue("Final RMS should be smoothed (less than raw input)", results[3].rms < 0.4f)
        assertTrue("Final peak should be smoothed (less than raw input)", results[3].peak < 0.8f)
    }
    
    @Test
    fun testProcessLevelSequenceWithMismatchedArrays() {
        val rmsSequence = floatArrayOf(0.1f, 0.2f)
        val peakSequence = floatArrayOf(0.2f, 0.4f, 0.6f) // Different size
        
        val results = micProcessor.processLevelSequence(rmsSequence, peakSequence)
        
        assertEquals("Should return empty list for mismatched input sizes", 0, results.size)
    }
    
    @Test
    fun testGetInternalState() {
        // Requirement 6.5: Expose internal state for debugging
        micProcessor.configure(smoothingEnabled = true, smoothingFactor = 0.7f)
        
        // Process some data to change internal state
        val testSamples = floatArrayOf(0.5f, -0.5f)
        micProcessor.processTestBuffer(testSamples)
        
        val state = micProcessor.getInternalState()
        
        assertTrue("State should reflect smoothing enabled", state.smoothingEnabled)
        assertEquals("State should reflect smoothing factor", 0.7f, state.smoothingFactor, 0.001f)
        assertTrue("State should show non-zero smoothed RMS", state.smoothRms > 0.0f)
        assertTrue("State should show non-zero smoothed peak", state.smoothPeak > 0.0f)
    }
    
    @Test
    fun testSetInternalState() {
        // Requirement 6.2: Deterministic output for identical inputs
        val initialState = MicProcessorState(
            smoothingEnabled = true,
            smoothingFactor = 0.4f,
            smoothRms = 0.1f,
            smoothPeak = 0.2f
        )
        
        micProcessor.setInternalState(initialState)
        
        val retrievedState = micProcessor.getInternalState()
        
        assertEquals("Smoothing enabled should match", initialState.smoothingEnabled, retrievedState.smoothingEnabled)
        assertEquals("Smoothing factor should match", initialState.smoothingFactor, retrievedState.smoothingFactor, 0.001f)
        assertEquals("Smooth RMS should match", initialState.smoothRms, retrievedState.smoothRms, 0.001f)
        assertEquals("Smooth peak should match", initialState.smoothPeak, retrievedState.smoothPeak, 0.001f)
    }
    
    @Test
    fun testDeterministicOutput() {
        // Requirement 6.2: Deterministic output for identical inputs
        val testState = MicProcessorState(
            smoothingEnabled = true,
            smoothingFactor = 0.5f,
            smoothRms = 0.0f,
            smoothPeak = 0.0f
        )
        
        val testSamples = floatArrayOf(0.3f, -0.4f, 0.2f, -0.1f)
        
        // First run
        micProcessor.setInternalState(testState)
        val result1 = micProcessor.processTestBuffer(testSamples)
        
        // Second run with same state
        micProcessor.setInternalState(testState)
        val result2 = micProcessor.processTestBuffer(testSamples)
        
        // Results should be identical
        assertEquals("RMS should be deterministic", result1.rms, result2.rms, 0.0001f)
        assertEquals("Peak should be deterministic", result1.peak, result2.peak, 0.0001f)
    }
}