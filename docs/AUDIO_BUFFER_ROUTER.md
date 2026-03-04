# AudioBufferRouter Implementation

## Overview

The AudioBufferRouter is a real-time safe component that decouples audio data distribution from audio processing logic. It routes audio data to multiple processors independently, eliminating coupling between components like MicProcessor and FFT engines.

## Architecture

### Core Components

1. **AudioBufferRouter Protocol/Interface**
   - Defines the contract for routing audio data
   - Platform-specific implementations (iOS/Android)

2. **AudioProcessor Protocol/Interface**
   - Defines the contract for components that process audio data
   - Allows any component to receive routed audio data

3. **RealtimeAudioBufferRouter Implementation**
   - Real-time safe implementation of the router
   - No memory allocations or logging in routing methods
   - Minimal overhead for audio distribution

4. **Adapter Classes**
   - MicProcessorAdapter: Adapts MicProcessor to AudioProcessor interface
   - FFTProcessorAdapter: Placeholder for future FFT engine integration

## Key Features

### Real-Time Safety
- No memory allocations in routing methods
- No logging or I/O operations during routing
- Minimal CPU overhead for audio distribution
- Uses unsafe pointers (iOS) and direct array access (Android) for performance

### Decoupling
- MicProcessor and FFT engine are completely independent
- Each processor receives the same audio data but processes it independently
- Processors can be enabled/disabled without affecting others
- No compile-time or runtime dependencies between processors

### Extensibility
- Easy to add new processors by implementing AudioProcessor protocol
- No changes needed to existing processors when adding new ones
- Router handles distribution automatically
- Dynamic processor management at runtime

## Implementation Details

### iOS Implementation

```swift
protocol AudioBufferRouter {
    func routeBuffer(_ buffer: AVAudioPCMBuffer, to processors: [AudioProcessor])
    func routeSamples(_ samples: UnsafePointer<Float>, count: Int, timestamp: TimeInterval, to processors: [AudioProcessor])
}

protocol AudioProcessor {
    func processAudio(_ samples: UnsafePointer<Float>, count: Int, timestamp: TimeInterval)
}
```

### Android Implementation

```kotlin
interface AudioBufferRouter {
    fun routeSamples(samples: FloatArray, count: Int, timestamp: Long, processors: List<AudioProcessor>)
}

interface AudioProcessor {
    fun processAudio(samples: FloatArray, count: Int, timestamp: Long)
}
```

## Usage Example

### Basic Setup

```swift
// iOS
let router = RealtimeAudioBufferRouter()
let micProcessor = RealtimeMicProcessor()

let micAdapter = MicProcessorAdapter(micProcessor: micProcessor) { levelData in
    // Handle level data
}

let fftAdapter = FFTProcessorAdapter { fftData in
    // Handle FFT data
}

let processors = [micAdapter, fftAdapter]
```

```kotlin
// Android
val router = RealtimeAudioBufferRouter()
val micProcessor = RealtimeMicProcessor()

val micAdapter = MicProcessorAdapter(micProcessor) { levelData ->
    // Handle level data
}

val fftAdapter = FFTProcessorAdapter { fftData ->
    // Handle FFT data
}

val processors = listOf(micAdapter, fftAdapter)
```

### Audio Processing

```swift
// iOS - In audio callback
func processAudio(buffer: AVAudioPCMBuffer, time: AVAudioTime) {
    router.routeBuffer(buffer, to: processors)
}
```

```kotlin
// Android - In audio processing loop
fun processAudio(samples: FloatArray, count: Int, timestamp: Long) {
    router.routeSamples(samples, count, timestamp, processors)
}
```

## Requirements Satisfaction

### Requirement 3.3: Audio Data Routing
✅ **"THE Audio_Callback SHALL route audio data to both Mic_Processor and FFT_Engine independently"**

The AudioBufferRouter satisfies this requirement by:
- Routing the same audio data to all registered processors
- Each processor operates independently without knowledge of others
- No coupling between MicProcessor and FFT engine
- Processors can be enabled/disabled independently

### Real-Time Safety
✅ **No blocking operations in audio thread**

The router maintains real-time safety by:
- Using pre-allocated processor lists
- No memory allocations during routing
- No logging or I/O operations
- Direct memory access for performance

### Decoupling Benefits
✅ **Complete independence between processors**

- MicProcessor can work without FFT dependencies
- FFT can be completely disabled without affecting microphone processing
- Each processor can be tested in isolation
- Runtime configuration changes are safe

## Testing

### Unit Tests
- Router creation and basic functionality
- Routing with empty processor lists
- Routing with single and multiple processors
- Adapter functionality verification
- Error handling (zero count, invalid input)

### Integration Tests
- Integration with existing audio processing pipeline
- Performance characteristics under load
- Real-time safety validation
- Cross-platform consistency

## Future Enhancements

1. **Dynamic Processor Management**
   - Add/remove processors at runtime
   - Processor priority and ordering
   - Conditional routing based on processor state

2. **Performance Monitoring**
   - Routing overhead measurement
   - Processor execution time tracking
   - Real-time safety validation

3. **Advanced Routing**
   - Selective routing based on audio characteristics
   - Multi-channel routing support
   - Buffer format conversion

## Files Created

### Implementation Files
- `ios/AudioBufferRouter.swift` - iOS router implementation
- `android/src/main/java/com/realtimeaudio/AudioBufferRouter.kt` - Android router implementation

### Integration Examples
- `ios/AudioBufferRouterIntegration.swift` - iOS integration example
- `android/src/main/java/com/realtimeaudio/AudioBufferRouterIntegration.kt` - Android integration example

### Test Files
- `ios/__tests__/AudioBufferRouterTests.swift` - iOS unit tests
- `android/src/test/java/com/realtimeaudio/AudioBufferRouterTest.kt` - Android unit tests

### Documentation
- `docs/AUDIO_BUFFER_ROUTER.md` - This documentation file

## Conclusion

The AudioBufferRouter successfully implements the audio data routing system required by the real-time audio callback isolation specification. It provides a clean separation between audio data distribution and processing logic while maintaining real-time safety and enabling independent operation of audio processors.