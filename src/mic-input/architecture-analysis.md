# Current Architecture Analysis: Coupling Points Identification

## Executive Summary

This analysis examines the existing `AudioEngine` (Android) and `RealtimeAudioAnalyzer` (iOS) implementations to identify coupling points between microphone capture and DSP processing, routing, and orchestration logic. The current architecture violates the single responsibility principle by mixing audio capture with processing concerns, making it difficult to reuse the microphone layer across different audio applications.

## Current Architecture Overview

### Android Architecture (`AudioEngine.kt`)

```mermaid
graph TD
    A[AudioEngine] --> B[AudioRecord]
    A --> C[MicProcessor]
    A --> D[LevelSmoother]
    A --> E[FFTEngine]
    A --> F[AudioBufferRouter]
    
    B --> G[processAudio Thread]
    G --> H[DSP Processing]
    G --> I[Timestamp Generation]
    G --> J[Logging Operations]
    G --> K[Data Routing]
    
    H --> L[RMS Calculation]
    H --> M[Peak Detection]
    H --> N[FFT Analysis]
```

### iOS Architecture (`RealtimeAudioAnalyzer.swift`)

```mermaid
graph TD
    A[RealtimeAudioAnalyzer] --> B[AVAudioEngine]
    A --> C[MicProcessor]
    A --> D[LevelSmoother]
    A --> E[FFTEngine]
    A --> F[AudioBufferRouter]
    
    B --> G[processAudio Callback]
    G --> H[DSP Processing]
    G --> I[Timestamp Generation]
    G --> J[Logging Operations]
    G --> K[Data Routing]
    
    H --> L[RMS Calculation]
    H --> M[Peak Detection]
    H --> N[FFT Analysis]
```

## Identified Coupling Points

### 1. DSP Logic Mixed Within Mic Capture Code

**Location**: `AudioEngine.processAudio()` (Android), `RealtimeAudioAnalyzer.processAudio()` (iOS)

**Current Implementation**:
- **Android**: Lines 150-220 in `AudioEngine.kt`
  ```kotlin
  // DSP processing directly in audio capture thread
  val processors = mutableListOf<AudioProcessor>()
  micProcessor?.let { processor ->
      val micAdapter = MicProcessorAdapter(processor) { levelData ->
          // Apply smoothing if enabled
          val smoothedData = levelSmoother?.let { smoother ->
              val (smoothRms, smoothPeak) = smoother.smooth(levelData.rms, levelData.peak)
              LevelData(smoothRms, smoothPeak, levelData.timestamp)
          } ?: levelData
          currentLevelData = smoothedData
      }
      processors.add(micAdapter)
  }
  ```

- **iOS**: Lines 180-220 in `RealtimeAudioAnalyzer.swift`
  ```swift
  // DSP processing directly in audio capture callback
  if let micProcessor = micProcessor {
      let micAdapter = MicProcessorAdapter(micProcessor: micProcessor) { [weak self] levelData in
          let smoothedData: LevelData
          if let smoother = self?.levelSmoother {
              let (smoothRms, smoothPeak) = smoother.smooth(rms: levelData.rms, peak: levelData.peak)
              smoothedData = LevelData(rms: smoothRms, peak: smoothPeak, timestamp: levelData.timestamp)
          } else {
              smoothedData = levelData
          }
          self?.currentLevelData = smoothedData
      }
      processors.append(micAdapter)
  }
  ```

**Coupling Issues**:
- Microphone capture classes directly instantiate and manage DSP processors
- RMS, peak detection, and FFT logic are orchestrated within the mic layer
- Changes to DSP requirements require modifications to mic capture code
- Impossible to use mic capture without DSP processing overhead

### 2. Timestamp Generation in Real-Time Threads

**Location**: Multiple locations in audio callbacks

**Current Implementation**:
- **Android**: `AudioEngine.processAudio()` line 165
  ```kotlin
  val now = System.currentTimeMillis()
  if (now - lastCallbackTime >= updateIntervalMs) {
      // Timestamp generation in real-time thread
      audioBufferRouter?.routeSamples(floatBuffer, readCount, now, processors)
  }
  ```

- **iOS**: `RealtimeAudioAnalyzer.processAudio()` line 195
  ```swift
  let now = Date().timeIntervalSince1970
  if callbackRateHz > 0, now - lastCallbackTime < (1.0 / callbackRateHz) {
      return
  }
  lastCallbackTime = now
  ```

**Coupling Issues**:
- Timestamp generation occurs in real-time audio threads
- System calls (`System.currentTimeMillis()`, `Date().timeIntervalSince1970`) in audio callbacks
- Timing logic mixed with audio capture logic
- Rate limiting logic embedded in mic capture layer

### 3. Logging in Real-Time Audio Path

**Location**: Audio processing callbacks and error handling

**Current Implementation**:
- **Android**: `AudioEngine.processAudio()` error handling
  ```kotlin
  if (readCount < 0) {
      // Error reading audio - break silently to avoid blocking
      break  // Comment indicates awareness but still potential for logging
  }
  ```

- **iOS**: `RealtimeAudioAnalyzer.processAudio()` 
  ```swift
  guard let channelData = buffer.floatChannelData else { 
      return  // Silent failure but potential for logging in debug builds
  }
  ```

**Current Mitigation**:
- Both platforms use `RTSafeLogger` for asynchronous logging
- Real-time threads mostly avoid direct logging calls
- However, error handling paths still contain potential logging violations

**Coupling Issues**:
- Error handling logic mixed with audio capture
- Debug/telemetry collection concerns embedded in mic layer
- Logging configuration affects mic capture behavior

### 4. Audio Routing Logic in Microphone Layer

**Location**: `AudioEngine.processAudio()` and `RealtimeAudioAnalyzer.processAudio()`

**Current Implementation**:
- **Android**: Lines 170-190
  ```kotlin
  // Create processors list for routing
  val processors = mutableListOf<AudioProcessor>()
  
  // Add microphone processor adapter
  micProcessor?.let { processor -> /* ... */ }
  
  // Add FFT processor adapter if FFT is enabled
  if (emitFft) {
      fftEngine?.let { engine -> /* ... */ }
  }
  
  // Route audio data to all processors
  audioBufferRouter?.routeSamples(floatBuffer, readCount, now, processors)
  ```

- **iOS**: Similar pattern in `processAudio()` method

**Coupling Issues**:
- Mic capture layer decides which processors receive audio data
- Routing logic embedded within audio capture callbacks
- Processor registration/management handled by mic layer
- Cannot route audio to external consumers without modifying mic code

### 5. Configuration Management Coupling

**Location**: Constructor and configuration methods

**Current Implementation**:
- **Android**: `AudioEngine` constructor and configuration methods
  ```kotlin
  // DSP Configuration mixed with audio capture config
  private var emitFft = true
  private var emitTimeData = true
  private var smoothingEnabled = true
  private var smoothingFactor = 0.5f
  private var fftSize = 1024
  private var downsampleBins = -1
  ```

- **iOS**: Similar configuration mixing in `RealtimeAudioAnalyzer`
  ```swift
  private var emitFft: Bool = true
  private var emitTimeData: Bool = true
  private var smoothingEnabled: Bool = true
  private var smoothingFactor: Float = 0.5
  private var fftSize: Int = 1024
  private var downsampleBins: Int = -1
  ```

**Coupling Issues**:
- Audio capture configuration mixed with DSP configuration
- Mic layer must understand FFT, smoothing, and analysis parameters
- Configuration changes require mic layer restarts
- Cannot configure DSP independently of mic capture

## Public API Analysis for Backward Compatibility

### React Native Bridge API

**Current Public Interface** (`src/index.ts`):
```typescript
interface AnalysisConfig {
  fftSize?: number;
  sampleRate?: number;
  windowFunction?: 'hanning' | 'hamming' | 'blackman' | 'rectangular';
  smoothing?: number;
  enableTimeData?: boolean;
}

const RealtimeAudioAnalyzer = {
  startAnalysis(config: AnalysisConfig): Promise<void>
  stopAnalysis(): Promise<void>
  isAnalyzing(): Promise<boolean>
  getAnalysisConfig(): Promise<AnalysisConfig>
  setSmoothing(enabled: boolean, factor: number): Promise<void>
  setFftConfig(fftSize: number, downsampleBins: number): Promise<void>
  setTimeDataConfig(enabled: boolean): Promise<void>
  
  // Event subscription
  onData(listener: (e: AudioAnalysisEvent) => void): Subscription
}
```

**Event Data Format**:
```typescript
interface AudioAnalysisEvent {
  frequencyData: number[];  // FFT magnitude data
  timeData: number[];       // Raw PCM samples
  volume: number;           // RMS level
  peak: number;             // Peak level
  timestamp: number;        // Timestamp in milliseconds
  rms?: number;             // Alternative RMS field
  fft?: number[];           // Alternative FFT field
}
```

### Native Module APIs

**Android** (`RealtimeAudioAnalyzerModule.kt`):
```kotlin
override fun startAnalysis(config: ReadableMap, promise: Promise)
override fun stopAnalysis(promise: Promise)
override fun isAnalyzing(promise: Promise)
override fun getAnalysisConfig(promise: Promise)
override fun setSmoothing(enabled: Boolean, factor: Double, promise: Promise)
override fun setFftConfig(fftSize: Double, downsampleBins: Double, promise: Promise)
override fun setTimeDataConfig(enabled: Boolean, promise: Promise)
```

**iOS** (`RealtimeAudioAnalyzer.swift`):
```swift
@objc(startAnalysis:withResolver:withRejecter:)
func startAnalysis(config: NSDictionary, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock)

@objc(stopAnalysis:withRejecter:)
func stopAnalysis(resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock)

// Additional methods for configuration...
```

## Real-Time Thread Violations

### Current Violations Identified

1. **System Calls in Audio Callbacks**:
   - `System.currentTimeMillis()` (Android)
   - `Date().timeIntervalSince1970` (iOS)
   - Potential memory allocations in error paths

2. **Complex Logic in Real-Time Threads**:
   - Processor list creation and management
   - Conditional routing logic
   - Rate limiting calculations

3. **Potential Blocking Operations**:
   - Error handling that could trigger logging
   - Configuration updates during audio processing
   - Thread synchronization for state updates

### Current Mitigations

1. **RTSafeLogger Implementation**:
   - Lock-free ring buffer for log messages
   - Separate processing thread for actual logging
   - Atomic operations for thread safety

2. **Pre-allocated Buffers**:
   - FFT engines use pre-allocated buffers
   - Audio processing uses fixed-size arrays

3. **Error Handling Patterns**:
   - Silent failures in critical paths
   - Deferred error reporting to background threads

## Recommendations for Refactoring

### 1. Extract Clean MicInput Interface

Create a minimal interface that only handles:
- Audio capture configuration (sample rate, channels, buffer size)
- Raw PCM callback delivery
- Start/stop/status operations

### 2. Move DSP Processing External

Extract all DSP logic to external processors:
- `RMSProcessor` for level calculations
- `PeakDetector` for peak detection
- `FFTAnalyzer` for frequency analysis

### 3. Implement External AudioDispatcher

Create routing component outside mic layer:
- Receives raw PCM from MicInput
- Distributes to registered consumers
- Handles consumer failure isolation

### 4. Create Backward Compatibility Adapter

Implement adapter layer that:
- Wraps new MicInput + AudioDispatcher architecture
- Preserves existing public API methods
- Maintains same event emission patterns
- Provides identical data formats

### 5. Remove Real-Time Thread Violations

Eliminate from audio callbacks:
- Timestamp generation (move to consumers)
- Logging operations (already mostly done)
- Complex routing logic (move to AudioDispatcher)
- Configuration management (move to orchestrator)

## Impact Assessment

### Benefits of Refactoring

1. **Reusability**: MicInput can be used across different audio applications
2. **Testability**: Clean interfaces enable better unit testing
3. **Performance**: Reduced overhead in real-time threads
4. **Maintainability**: Clear separation of concerns
5. **Extensibility**: Easy to add new DSP processors

### Risks and Mitigation

1. **Backward Compatibility**: Mitigated by adapter layer
2. **Performance Regression**: Mitigated by careful design and benchmarking
3. **Complexity**: Mitigated by incremental refactoring approach
4. **Testing Overhead**: Mitigated by property-based testing strategy

## Conclusion

The current architecture exhibits significant coupling between microphone capture and DSP processing concerns. The identified coupling points prevent reusability and violate real-time safety principles. The proposed refactoring will create a clean, reusable microphone input layer while maintaining backward compatibility through an adapter pattern.

The analysis reveals that while the current implementation has some real-time safety mitigations (RTSafeLogger, pre-allocated buffers), there are still violations in timestamp generation and routing logic that need to be addressed in the refactor.