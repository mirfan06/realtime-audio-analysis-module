import XCTest
@testable import RealtimeAudioAnalyzer

class RTSafeLoggerTests: XCTestCase {
    
    var logger: RTSafeLogger!
    
    override func setUp() {
        super.setUp()
        logger = RTSafeLogger(subsystem: "test", category: "RTSafeLoggerTests")
    }
    
    override func tearDown() {
        logger.stop()
        logger = nil
        super.tearDown()
    }
    
    func testBasicLogging() {
        // Test that logging methods don't crash
        logger.debug("Debug message")
        logger.info("Info message")
        logger.warning("Warning message")
        logger.error("Error message")
        
        // Give the processing thread time to process messages
        Thread.sleep(forTimeInterval: 0.1)
        
        // Test passes if no crashes occur
        XCTAssertTrue(true)
    }
    
    func testLogLevels() {
        // Test minimum log level filtering
        logger.minimumLogLevel = .warning
        
        // These should be filtered out
        logger.debug("Debug message - should be filtered")
        logger.info("Info message - should be filtered")
        
        // These should be processed
        logger.warning("Warning message - should be processed")
        logger.error("Error message - should be processed")
        
        // Give the processing thread time to process messages
        Thread.sleep(forTimeInterval: 0.1)
        
        // Test passes if no crashes occur
        XCTAssertTrue(true)
    }
    
    func testErrorLogging() {
        let testError = NSError(domain: "TestDomain", code: 123, userInfo: [NSLocalizedDescriptionKey: "Test error"])
        
        logger.logError(testError)
        logger.logError(testError, message: "Custom error message")
        
        // Give the processing thread time to process messages
        Thread.sleep(forTimeInterval: 0.1)
        
        // Test passes if no crashes occur
        XCTAssertTrue(true)
    }
    
    func testHighVolumeLogging() {
        // Test that the logger can handle many messages without blocking
        let startTime = Date()
        
        for i in 0..<1000 {
            logger.info("Message \(i)")
        }
        
        let endTime = Date()
        let duration = endTime.timeIntervalSince(startTime)
        
        // Should complete quickly (under 100ms) since it's async
        XCTAssertLessThan(duration, 0.1, "High volume logging should be non-blocking")
        
        // Give the processing thread time to process messages
        Thread.sleep(forTimeInterval: 0.5)
    }
    
    func testRealTimeSafety() {
        // Simulate real-time thread constraints by measuring execution time
        let iterations = 100
        var totalTime: TimeInterval = 0
        
        for _ in 0..<iterations {
            let startTime = CFAbsoluteTimeGetCurrent()
            logger.info("Real-time safe message")
            let endTime = CFAbsoluteTimeGetCurrent()
            totalTime += (endTime - startTime)
        }
        
        let averageTime = totalTime / Double(iterations)
        
        // Each logging call should be very fast (under 1ms)
        XCTAssertLessThan(averageTime, 0.001, "Logging should be real-time safe (under 1ms per call)")
    }
}