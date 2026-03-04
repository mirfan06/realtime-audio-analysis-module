package com.realtimeaudio

import android.util.Log
import java.text.SimpleDateFormat
import java.util.*
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
import kotlin.concurrent.thread

/**
 * Log levels for the real-time safe logger
 */
enum class RTLogLevel(val priority: Int, val tag: String) {
    DEBUG(Log.DEBUG, "[DEBUG]"),
    INFO(Log.INFO, "[INFO]"),
    WARNING(Log.WARN, "[WARN]"),
    ERROR(Log.ERROR, "[ERROR]");
    
    companion object {
        fun fromPriority(priority: Int): RTLogLevel? {
            return values().find { it.priority == priority }
        }
    }
}

/**
 * A log entry in the ring buffer
 */
private data class LogEntry(
    val message: String,
    val level: RTLogLevel,
    val timestamp: Long,
    val file: String,
    val function: String,
    val line: Int
)

/**
 * Real-time safe logger that uses a lock-free ring buffer
 * to queue log messages for processing on a separate thread
 */
class RTSafeLogger(
    private val tag: String = "RealtimeAudio",
    private val subsystem: String = "com.realtimeaudio"
) {
    
    companion object {
        /** Maximum number of log entries in the ring buffer */
        private const val BUFFER_SIZE = 1024
        
        /** Global logger instance */
        val instance = RTSafeLogger()
    }
    
    // MARK: - Configuration
    
    /** Minimum log level to process */
    var minimumLogLevel: RTLogLevel = RTLogLevel.INFO
    
    // MARK: - Ring Buffer Implementation
    
    /** Lock-free ring buffer for log entries */
    private val buffer = arrayOfNulls<LogEntry>(BUFFER_SIZE)
    
    /** Write index (atomic) */
    private val writeIndex = AtomicInteger(0)
    
    /** Read index (atomic) */
    private val readIndex = AtomicInteger(0)
    
    /** Processing thread */
    private var processingThread: Thread? = null
    
    /** Flag to stop processing */
    private val shouldStop = AtomicBoolean(false)
    
    /** Date formatter for timestamps */
    private val dateFormatter = SimpleDateFormat("HH:mm:ss.SSS", Locale.US)
    
    // MARK: - Initialization
    
    init {
        startProcessingThread()
    }
    
    // MARK: - Public Interface
    
    /**
     * Log a message asynchronously (real-time safe)
     * This method is lock-free and safe to call from audio threads
     */
    fun logAsync(
        message: String,
        level: RTLogLevel,
        file: String = getCallerInfo().first,
        function: String = getCallerInfo().second,
        line: Int = getCallerInfo().third
    ) {
        // Skip if below minimum log level
        if (level.priority < minimumLogLevel.priority) return
        
        // Create log entry
        val entry = LogEntry(
            message = message,
            level = level,
            timestamp = System.currentTimeMillis(),
            file = file,
            function = function,
            line = line
        )
        
        // Try to write to ring buffer (lock-free)
        val currentWrite = writeIndex.get()
        val nextWrite = (currentWrite + 1) % BUFFER_SIZE
        
        // Check if buffer is full (would overwrite unread data)
        val currentRead = readIndex.get()
        if (nextWrite == currentRead) {
            // Buffer is full - drop the message to maintain real-time safety
            return
        }
        
        // Write entry to buffer
        buffer[currentWrite] = entry
        
        // Update write index (this makes the entry visible to the reader)
        writeIndex.set(nextWrite)
    }
    
    /**
     * Log an error asynchronously (real-time safe)
     */
    fun logError(
        error: Throwable,
        message: String? = null,
        file: String = getCallerInfo().first,
        function: String = getCallerInfo().second,
        line: Int = getCallerInfo().third
    ) {
        val errorMessage = message ?: "Error occurred"
        val fullMessage = "$errorMessage: ${error.message ?: error.javaClass.simpleName}"
        logAsync(fullMessage, RTLogLevel.ERROR, file, function, line)
    }
    
    /**
     * Log a debug message asynchronously (real-time safe)
     */
    fun debug(
        message: String,
        file: String = getCallerInfo().first,
        function: String = getCallerInfo().second,
        line: Int = getCallerInfo().third
    ) {
        logAsync(message, RTLogLevel.DEBUG, file, function, line)
    }
    
    /**
     * Log an info message asynchronously (real-time safe)
     */
    fun info(
        message: String,
        file: String = getCallerInfo().first,
        function: String = getCallerInfo().second,
        line: Int = getCallerInfo().third
    ) {
        logAsync(message, RTLogLevel.INFO, file, function, line)
    }
    
    /**
     * Log a warning message asynchronously (real-time safe)
     */
    fun warning(
        message: String,
        file: String = getCallerInfo().first,
        function: String = getCallerInfo().second,
        line: Int = getCallerInfo().third
    ) {
        logAsync(message, RTLogLevel.WARNING, file, function, line)
    }
    
    /**
     * Log an error message asynchronously (real-time safe)
     */
    fun error(
        message: String,
        file: String = getCallerInfo().first,
        function: String = getCallerInfo().second,
        line: Int = getCallerInfo().third
    ) {
        logAsync(message, RTLogLevel.ERROR, file, function, line)
    }
    
    /**
     * Stop the logger and processing thread
     */
    fun stop() {
        shouldStop.set(true)
        processingThread?.interrupt()
        
        // Wait for thread to finish
        processingThread?.let { thread ->
            try {
                thread.join(100) // Wait up to 100ms
            } catch (e: InterruptedException) {
                Thread.currentThread().interrupt()
            }
        }
        processingThread = null
    }
    
    // MARK: - Private Implementation
    
    private fun startProcessingThread() {
        processingThread = thread(
            start = true,
            isDaemon = true,
            name = "RTSafeLogger.ProcessingThread"
        ) {
            processLogEntries()
        }
    }
    
    private fun processLogEntries() {
        while (!shouldStop.get() && !Thread.currentThread().isInterrupted) {
            try {
                // Process available log entries
                var processedCount = 0
                val maxBatchSize = 10 // Process up to 10 entries per iteration
                
                while (processedCount < maxBatchSize) {
                    val currentRead = readIndex.get()
                    val currentWrite = writeIndex.get()
                    
                    // Check if there are entries to process
                    if (currentRead == currentWrite) {
                        break // No entries available
                    }
                    
                    // Read entry from buffer
                    val entry = buffer[currentRead] ?: break
                    
                    // Clear the buffer slot
                    buffer[currentRead] = null
                    
                    // Update read index
                    val nextRead = (currentRead + 1) % BUFFER_SIZE
                    readIndex.set(nextRead)
                    
                    // Process the log entry
                    processLogEntry(entry)
                    processedCount++
                }
                
                // Sleep briefly to avoid busy waiting
                Thread.sleep(10) // 10ms
                
            } catch (e: InterruptedException) {
                Thread.currentThread().interrupt()
                break
            } catch (e: Exception) {
                // Log processing error using Android Log directly
                Log.e(tag, "Error in RTSafeLogger processing thread", e)
            }
        }
        
        // Process any remaining entries before shutting down
        flushRemainingEntries()
    }
    
    private fun processLogEntry(entry: LogEntry) {
        try {
            // Format the log message
            val timestamp = Date(entry.timestamp)
            val timeString = dateFormatter.format(timestamp)
            
            val formattedMessage = "$timeString ${entry.level.tag} [${entry.file}:${entry.line}] ${entry.function}: ${entry.message}"
            
            // Log using Android Log
            when (entry.level) {
                RTLogLevel.DEBUG -> Log.d(tag, formattedMessage)
                RTLogLevel.INFO -> Log.i(tag, formattedMessage)
                RTLogLevel.WARNING -> Log.w(tag, formattedMessage)
                RTLogLevel.ERROR -> Log.e(tag, formattedMessage)
            }
        } catch (e: Exception) {
            // Fallback logging if formatting fails
            Log.e(tag, "Failed to format log entry: ${entry.message}", e)
        }
    }
    
    private fun flushRemainingEntries() {
        // Process any remaining entries in the buffer
        while (true) {
            val currentRead = readIndex.get()
            val currentWrite = writeIndex.get()
            
            if (currentRead == currentWrite) {
                break // No more entries
            }
            
            buffer[currentRead]?.let { entry ->
                processLogEntry(entry)
                buffer[currentRead] = null
            }
            
            val nextRead = (currentRead + 1) % BUFFER_SIZE
            readIndex.set(nextRead)
        }
    }
    
    /**
     * Get caller information from stack trace
     * This is a simplified version - in production you might want more sophisticated caller detection
     */
    private fun getCallerInfo(): Triple<String, String, Int> {
        return try {
            val stackTrace = Thread.currentThread().stackTrace
            // Find the first stack frame that's not in this class
            val callerFrame = stackTrace.find { frame ->
                !frame.className.contains("RTSafeLogger") && 
                !frame.methodName.contains("getCallerInfo") &&
                frame.fileName != null
            }
            
            if (callerFrame != null) {
                Triple(
                    callerFrame.fileName ?: "Unknown",
                    callerFrame.methodName,
                    callerFrame.lineNumber
                )
            } else {
                Triple("Unknown", "Unknown", 0)
            }
        } catch (e: Exception) {
            Triple("Unknown", "Unknown", 0)
        }
    }
}

// MARK: - Global Logger Functions

/** Global real-time safe logger instance */
val rtLogger = RTSafeLogger.instance

/** Log debug message using global logger */
fun rtLogDebug(message: String) = rtLogger.debug(message)

/** Log info message using global logger */
fun rtLogInfo(message: String) = rtLogger.info(message)

/** Log warning message using global logger */
fun rtLogWarning(message: String) = rtLogger.warning(message)

/** Log error message using global logger */
fun rtLogError(message: String) = rtLogger.error(message)

/** Log error with exception using global logger */
fun rtLogError(error: Throwable, message: String? = null) = rtLogger.logError(error, message)