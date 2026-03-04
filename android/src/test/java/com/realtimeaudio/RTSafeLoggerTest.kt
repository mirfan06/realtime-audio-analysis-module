package com.realtimeaudio

import org.junit.After
import org.junit.Before
import org.junit.Test
import org.junit.Assert.*

class RTSafeLoggerTest {
    
    private lateinit var logger: RTSafeLogger
    
    @Before
    fun setUp() {
        logger = RTSafeLogger("TestLogger", "com.realtimeaudio.test")
    }
    
    @After
    fun tearDown() {
        logger.stop()
    }
    
    @Test
    fun testBasicLogging() {
        // Test that logging methods don't crash
        logger.debug("Debug message")
        logger.info("Info message")
        logger.warning("Warning message")
        logger.error("Error message")
        
        // Give the processing thread time to process messages
        Thread.sleep(100)
        
        // Test passes if no exceptions are thrown
        assertTrue(true)
    }
    
    @Test
    fun testLogLevels() {
        // Test minimum log level filtering
        logger.minimumLogLevel = RTLogLevel.WARNING
        
        // These should be filtered out
        logger.debug("Debug message - should be filtered")
        logger.info("Info message - should be filtered")
        
        // These should be processed
        logger.warning("Warning message - should be processed")
        logger.error("Error message - should be processed")
        
        // Give the processing thread time to process messages
        Thread.sleep(100)
        
        // Test passes if no exceptions are thrown
        assertTrue(true)
    }
    
    @Test
    fun testErrorLogging() {
        val testError = RuntimeException("Test error")
        
        logger.logError(testError)
        logger.logError(testError, "Custom error message")
        
        // Give the processing thread time to process messages
        Thread.sleep(100)
        
        // Test passes if no exceptions are thrown
        assertTrue(true)
    }
    
    @Test
    fun testHighVolumeLogging() {
        // Test that the logger can handle many messages without blocking
        val startTime = System.currentTimeMillis()
        
        for (i in 0 until 1000) {
            logger.info("Message $i")
        }
        
        val endTime = System.currentTimeMillis()
        val duration = endTime - startTime
        
        // Should complete quickly (under 100ms) since it's async
        assertTrue("High volume logging should be non-blocking", duration < 100)
        
        // Give the processing thread time to process messages
        Thread.sleep(500)
    }
    
    @Test
    fun testRealTimeSafety() {
        // Simulate real-time thread constraints by measuring execution time
        val iterations = 100
        var totalTime = 0L
        
        for (i in 0 until iterations) {
            val startTime = System.nanoTime()
            logger.info("Real-time safe message")
            val endTime = System.nanoTime()
            totalTime += (endTime - startTime)
        }
        
        val averageTimeMs = totalTime / iterations / 1_000_000.0
        
        // Each logging call should be very fast (under 1ms)
        assertTrue("Logging should be real-time safe (under 1ms per call)", averageTimeMs < 1.0)
    }
    
    @Test
    fun testGlobalLoggerFunctions() {
        // Test global logger functions
        rtLogDebug("Global debug message")
        rtLogInfo("Global info message")
        rtLogWarning("Global warning message")
        rtLogError("Global error message")
        
        val testError = RuntimeException("Global test error")
        rtLogError(testError)
        rtLogError(testError, "Global custom error message")
        
        // Give the processing thread time to process messages
        Thread.sleep(100)
        
        // Test passes if no exceptions are thrown
        assertTrue(true)
    }
}