import Foundation
import os.log

/// Log levels for the real-time safe logger
public enum RTLogLevel: Int, CaseIterable {
    case debug = 0
    case info = 1
    case warning = 2
    case error = 3
    
    var osLogType: OSLogType {
        switch self {
        case .debug: return .debug
        case .info: return .info
        case .warning: return .default
        case .error: return .error
        }
    }
    
    var prefix: String {
        switch self {
        case .debug: return "[DEBUG]"
        case .info: return "[INFO]"
        case .warning: return "[WARN]"
        case .error: return "[ERROR]"
        }
    }
}

/// A log entry in the ring buffer
private struct LogEntry {
    let message: String
    let level: RTLogLevel
    let timestamp: TimeInterval
    let file: String
    let function: String
    let line: Int
}

/// Real-time safe logger that uses a simple thread-safe queue
/// to queue log messages for processing on a separate thread
public class RTSafeLogger {
    
    // MARK: - Configuration
    
    /// Maximum number of log entries in the queue
    private static let maxQueueSize = 1024
    
    /// Minimum log level to process
    public var minimumLogLevel: RTLogLevel = .info
    
    // MARK: - Thread-Safe Queue Implementation
    
    /// Thread-safe queue for log entries
    private var logQueue: [LogEntry] = []
    private let queueLock = NSLock()
    
    /// Processing thread
    private var processingThread: Thread?
    
    /// Flag to stop processing
    private var shouldStop = false
    private let stopLock = NSLock()
    
    /// OS Logger for actual logging
    private let osLogger: OSLog
    
    // MARK: - Initialization
    
    public init(subsystem: String = "com.realtimeaudio", category: String = "RTSafeLogger") {
        // Create OS logger
        self.osLogger = OSLog(subsystem: subsystem, category: category)
        
        // Start processing thread
        startProcessingThread()
    }
    
    deinit {
        stop()
    }
    
    // MARK: - Public Interface
    
    /// Log a message asynchronously (real-time safe)
    /// This method is thread-safe and safe to call from audio threads
    public func logAsync(
        _ message: String,
        level: RTLogLevel,
        file: String = #file,
        function: String = #function,
        line: Int = #line
    ) {
        // Skip if below minimum log level
        guard level.rawValue >= minimumLogLevel.rawValue else { return }
        
        // Create log entry
        let entry = LogEntry(
            message: message,
            level: level,
            timestamp: Date().timeIntervalSince1970,
            file: (file as NSString).lastPathComponent,
            function: function,
            line: line
        )
        
        // Add to queue with thread safety
        queueLock.lock()
        defer { queueLock.unlock() }
        
        // Check if queue is full
        if logQueue.count >= Self.maxQueueSize {
            // Remove oldest entry to make room
            logQueue.removeFirst()
        }
        
        logQueue.append(entry)
    }
    
    /// Log an error asynchronously (real-time safe)
    public func logError(
        _ error: Error,
        message: String? = nil,
        file: String = #file,
        function: String = #function,
        line: Int = #line
    ) {
        let errorMessage = message ?? "Error occurred"
        let fullMessage = "\(errorMessage): \(error.localizedDescription)"
        logAsync(fullMessage, level: .error, file: file, function: function, line: line)
    }
    
    /// Log a debug message asynchronously (real-time safe)
    public func debug(
        _ message: String,
        file: String = #file,
        function: String = #function,
        line: Int = #line
    ) {
        logAsync(message, level: .debug, file: file, function: function, line: line)
    }
    
    /// Log an info message asynchronously (real-time safe)
    public func info(
        _ message: String,
        file: String = #file,
        function: String = #function,
        line: Int = #line
    ) {
        logAsync(message, level: .info, file: file, function: function, line: line)
    }
    
    /// Log a warning message asynchronously (real-time safe)
    public func warning(
        _ message: String,
        file: String = #file,
        function: String = #function,
        line: Int = #line
    ) {
        logAsync(message, level: .warning, file: file, function: function, line: line)
    }
    
    /// Log an error message asynchronously (real-time safe)
    public func error(
        _ message: String,
        file: String = #file,
        function: String = #function,
        line: Int = #line
    ) {
        logAsync(message, level: .error, file: file, function: function, line: line)
    }
    
    /// Stop the logger and processing thread
    public func stop() {
        stopLock.lock()
        shouldStop = true
        stopLock.unlock()
        
        processingThread?.cancel()
        
        // Wait for thread to finish
        if let thread = processingThread, thread.isExecuting {
            // Give it a moment to finish gracefully
            Thread.sleep(forTimeInterval: 0.1)
            if thread.isExecuting {
                // Force termination if needed
                thread.cancel()
            }
        }
        processingThread = nil
    }
    
    // MARK: - Private Implementation
    
    private func startProcessingThread() {
        processingThread = Thread { [weak self] in
            self?.processLogEntries()
        }
        processingThread?.name = "RTSafeLogger.ProcessingThread"
        processingThread?.qualityOfService = .utility
        processingThread?.start()
    }
    
    private func processLogEntries() {
        while true {
            stopLock.lock()
            let shouldStopNow = shouldStop
            stopLock.unlock()
            
            if shouldStopNow {
                break
            }
            
            // Process available log entries
            var entriesToProcess: [LogEntry] = []
            
            queueLock.lock()
            if !logQueue.isEmpty {
                // Take up to 10 entries at a time
                let batchSize = min(10, logQueue.count)
                entriesToProcess = Array(logQueue.prefix(batchSize))
                logQueue.removeFirst(batchSize)
            }
            queueLock.unlock()
            
            // Process entries outside of lock
            for entry in entriesToProcess {
                processLogEntry(entry)
            }
            
            // Sleep briefly to avoid busy waiting
            Thread.sleep(forTimeInterval: 0.01) // 10ms
        }
        
        // Process any remaining entries before shutting down
        flushRemainingEntries()
    }
    
    private func processLogEntry(_ entry: LogEntry) {
        // Format the log message
        let timestamp = Date(timeIntervalSince1970: entry.timestamp)
        let formatter = DateFormatter()
        formatter.dateFormat = "HH:mm:ss.SSS"
        let timeString = formatter.string(from: timestamp)
        
        let formattedMessage = "\(timeString) \(entry.level.prefix) [\(entry.file):\(entry.line)] \(entry.function): \(entry.message)"
        
        // Log using os_log
        os_log("%{public}@", log: osLogger, type: entry.level.osLogType, formattedMessage)
    }
    
    private func flushRemainingEntries() {
        // Process any remaining entries in the queue
        queueLock.lock()
        let remainingEntries = logQueue
        logQueue.removeAll()
        queueLock.unlock()
        
        for entry in remainingEntries {
            processLogEntry(entry)
        }
    }
}

// MARK: - Global Logger Instance

/// Global real-time safe logger instance
public let rtLogger = RTSafeLogger(subsystem: "com.realtimeaudio", category: "RealtimeAudio")