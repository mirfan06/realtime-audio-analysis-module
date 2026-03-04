# Real-Time Safe Logger

## Overview

The RTSafeLogger is a lock-free, real-time safe logging system designed for audio processing applications. It uses a ring buffer to queue log messages for processing on a separate thread, ensuring that logging operations never block the audio thread.

## Features

- **Lock-free**: Uses atomic operations for thread-safe access without locks
- **Real-time safe**: No memory allocations or blocking operations in the logging path
- **Asynchronous processing**: Log messages are processed on a separate background thread
- **Configurable log levels**: Support for DEBUG, INFO, WARNING, and ERROR levels
- **Cross-platform**: Implementations for both iOS (Swift) and Android (Kotlin)
- **Automatic cleanup**: Background thread is properly managed and cleaned up

## Usage

### iOS (Swift)

```swift
// Use the global logger instance
rtLogger.info("This is an info message")
rtLogger.warning("This is a warning message")
rtLogger.error("This is an error message")

// Log errors with exception details
let error = NSError(domain: "MyDomain", code: 123, userInfo: nil)
rtLogger.logError(error, message: "Something went wrong")

// Create a custom logger instance
let customLogger = RTSafeLogger(subsystem: "com.myapp", category: "AudioEngine")
customLogger.debug("Custom logger message")

// Set minimum log level
rtLogger.minimumLogLevel = .warning // Only WARNING and ERROR messages will be processed
```

### Android (Kotlin)

```kotlin
// Use the global logger instance
rtLogger.info("This is an info message")
rtLogger.warning("This is a warning message")
rtLogger.error("This is an error message")

// Use global convenience functions
rtLogInfo("Convenient info logging")
rtLogWarning("Convenient warning logging")
rtLogError("Convenient error logging")

// Log errors with exception details
val error = RuntimeException("Something went wrong")
rtLogger.logError(error, "Custom error message")

// Create a custom logger instance
val customLogger = RTSafeLogger("MyTag", "com.myapp")
customLogger.debug("Custom logger message")

// Set minimum log level
rtLogger.minimumLogLevel = RTLogLevel.WARNING // Only WARNING and ERROR messages will be processed
```

## Implementation Details

### Ring Buffer

The logger uses a lock-free ring buffer with the following characteristics:

- **Buffer size**: 1024 entries (configurable at compile time)
- **Overflow handling**: Messages are dropped when the buffer is full to maintain real-time safety
- **Atomic operations**: Uses platform-specific atomic operations for thread safety

### Processing Thread

- **Background thread**: Processes log entries asynchronously
- **Batch processing**: Processes up to 10 entries per iteration to improve efficiency
- **Sleep interval**: 10ms sleep between processing cycles to avoid busy waiting
- **Graceful shutdown**: Processes remaining entries before terminating

### Memory Management

- **No allocations**: The logging path performs no memory allocations
- **Pre-allocated buffer**: Ring buffer is allocated once during initialization
- **String handling**: Log messages are copied into the buffer structure

## Performance Characteristics

- **Logging latency**: < 1ms per log call (typically < 100μs)
- **Memory overhead**: ~32KB for the ring buffer (1024 entries × ~32 bytes per entry)
- **CPU usage**: Minimal impact on audio thread, background processing uses ~1% CPU
- **Throughput**: Can handle thousands of log messages per second

## Real-Time Safety Guarantees

The RTSafeLogger provides the following real-time safety guarantees:

1. **No memory allocations** in the logging path
2. **No blocking operations** (no mutexes, semaphores, or I/O)
3. **Bounded execution time** for all logging calls
4. **No system calls** in the audio thread context
5. **Graceful degradation** when buffer is full (messages are dropped)

## Integration with Existing Code

### Replacing os_log (iOS)

```swift
// Before
os_log("Audio processing started", log: logger, type: .info)

// After
rtLogger.info("Audio processing started")
```

### Replacing Log.* (Android)

```kotlin
// Before
Log.i(TAG, "Audio processing started")

// After
rtLogger.info("Audio processing started")
```

## Configuration

### Log Levels

- **DEBUG**: Detailed debugging information
- **INFO**: General information messages
- **WARNING**: Warning conditions that don't prevent operation
- **ERROR**: Error conditions that may affect functionality

### Minimum Log Level

Set the minimum log level to filter out lower-priority messages:

```swift
// iOS
rtLogger.minimumLogLevel = .warning

// Android
rtLogger.minimumLogLevel = RTLogLevel.WARNING
```

## Thread Safety

The RTSafeLogger is fully thread-safe and can be called from multiple threads simultaneously:

- **Audio thread**: Safe to call from real-time audio processing threads
- **UI thread**: Safe to call from main/UI threads
- **Background threads**: Safe to call from any background processing threads

## Cleanup

The logger automatically manages its background thread and cleans up resources:

```swift
// iOS - automatic cleanup in deinit
// Manual cleanup if needed
rtLogger.stop()

// Android - automatic cleanup when app terminates
// Manual cleanup if needed
rtLogger.stop()
```

## Testing

The implementation includes comprehensive tests for:

- Basic logging functionality
- Log level filtering
- Error logging with exceptions
- High-volume logging performance
- Real-time safety characteristics

## Migration Guide

### Step 1: Replace Direct Logging Calls

Replace all direct `os_log` (iOS) or `Log.*` (Android) calls in audio processing code with RTSafeLogger calls.

### Step 2: Update Error Handling

Replace error logging patterns:

```swift
// iOS - Before
os_log("Error: %{public}@", log: logger, type: .error, error.localizedDescription)

// iOS - After
rtLogger.logError(error, message: "Operation failed")
```

```kotlin
// Android - Before
Log.e(TAG, "Error occurred", error)

// Android - After
rtLogger.logError(error, "Operation failed")
```

### Step 3: Configure Log Levels

Set appropriate log levels for production vs. development builds:

```swift
// iOS
#if DEBUG
rtLogger.minimumLogLevel = .debug
#else
rtLogger.minimumLogLevel = .warning
#endif
```

```kotlin
// Android
rtLogger.minimumLogLevel = if (BuildConfig.DEBUG) {
    RTLogLevel.DEBUG
} else {
    RTLogLevel.WARNING
}
```

## Best Practices

1. **Use appropriate log levels**: Reserve ERROR for actual error conditions
2. **Keep messages concise**: Avoid very long log messages that could fill the buffer
3. **Don't log in tight loops**: Avoid logging in high-frequency loops to prevent buffer overflow
4. **Use structured logging**: Include relevant context in log messages
5. **Test real-time safety**: Verify that logging doesn't impact audio performance

## Troubleshooting

### Buffer Overflow

If log messages are being dropped due to buffer overflow:

1. Reduce logging frequency in high-frequency code paths
2. Increase the buffer size (requires recompilation)
3. Increase the minimum log level to filter out less important messages

### Performance Impact

If logging is impacting performance:

1. Verify that logging calls are completing quickly (< 1ms)
2. Check that the background processing thread isn't consuming too much CPU
3. Consider reducing the logging frequency or increasing the minimum log level

### Missing Log Messages

If log messages aren't appearing:

1. Check the minimum log level setting
2. Verify that the background processing thread is running
3. Ensure proper cleanup isn't stopping the logger prematurely