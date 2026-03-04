package com.realtimeaudio

import org.junit.Test
import org.junit.Assert.*

class LevelSmootherTest {

    @Test
    fun testSmootherInitialization() {
        val smoother = LevelSmoother()
        
        // Test initial state - should pass through values when disabled
        val result = smoother.smooth(0.5f, 0.8f)
        assertEquals(0.5f, result.first, 0.001f)
        assertEquals(0.8f, result.second, 0.001f)
    }

    @Test
    fun testSmootherDisabled() {
        val smoother = LevelSmoother()
        smoother.configure(enabled = false, factor = 0.3f)
        
        // Should pass through values without smoothing
        val result1 = smoother.smooth(0.5f, 0.8f)
        assertEquals(0.5f, result1.first, 0.001f)
        assertEquals(0.8f, result1.second, 0.001f)
        
        val result2 = smoother.smooth(0.2f, 0.9f)
        assertEquals(0.2f, result2.first, 0.001f)
        assertEquals(0.9f, result2.second, 0.001f)
    }

    @Test
    fun testSmootherEnabled() {
        val smoother = LevelSmoother()
        smoother.configure(enabled = true, factor = 0.5f)
        
        // First call should initialize smoothed values
        val result1 = smoother.smooth(1.0f, 1.0f)
        assertEquals(0.5f, result1.first, 0.001f)  // 0 + (1.0 - 0) * 0.5
        assertEquals(0.5f, result1.second, 0.001f)
        
        // Second call should continue smoothing
        val result2 = smoother.smooth(1.0f, 1.0f)
        assertEquals(0.75f, result2.first, 0.001f)  // 0.5 + (1.0 - 0.5) * 0.5
        assertEquals(0.75f, result2.second, 0.001f)
    }

    @Test
    fun testSmootherReset() {
        val smoother = LevelSmoother()
        smoother.configure(enabled = true, factor = 0.5f)
        
        // Build up some smoothed state
        smoother.smooth(1.0f, 1.0f)
        smoother.smooth(1.0f, 1.0f)
        
        // Reset should clear state
        smoother.reset()
        
        // Next call should start from zero again
        val result = smoother.smooth(1.0f, 1.0f)
        assertEquals(0.5f, result.first, 0.001f)
        assertEquals(0.5f, result.second, 0.001f)
    }

    @Test
    fun testSmootherFactorClamping() {
        val smoother = LevelSmoother()
        
        // Test factor clamping to valid range
        smoother.configure(enabled = true, factor = -0.5f)  // Should clamp to 0.0
        val result1 = smoother.smooth(1.0f, 1.0f)
        assertEquals(0.0f, result1.first, 0.001f)  // No change with factor 0.0
        assertEquals(0.0f, result1.second, 0.001f)
        
        smoother.configure(enabled = true, factor = 1.5f)  // Should clamp to 1.0
        val result2 = smoother.smooth(1.0f, 1.0f)
        assertEquals(1.0f, result2.first, 0.001f)  // Full change with factor 1.0
        assertEquals(1.0f, result2.second, 0.001f)
    }

    @Test
    fun testIndependentRmsAndPeakSmoothing() {
        val smoother = LevelSmoother()
        smoother.configure(enabled = true, factor = 0.5f)
        
        // Test that RMS and peak are smoothed independently
        val result1 = smoother.smooth(0.8f, 0.2f)
        assertEquals(0.4f, result1.first, 0.001f)   // RMS: 0 + (0.8 - 0) * 0.5
        assertEquals(0.1f, result1.second, 0.001f)  // Peak: 0 + (0.2 - 0) * 0.5
        
        val result2 = smoother.smooth(0.2f, 0.8f)
        assertEquals(0.3f, result2.first, 0.001f)   // RMS: 0.4 + (0.2 - 0.4) * 0.5
        assertEquals(0.45f, result2.second, 0.001f) // Peak: 0.1 + (0.8 - 0.1) * 0.5
    }
}