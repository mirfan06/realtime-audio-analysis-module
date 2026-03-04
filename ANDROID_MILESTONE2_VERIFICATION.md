# Android Milestone 2 Verification

## Overview
This document locates the three key components that complete the Android realtime audio analysis pipeline for Milestone 2.

---

## 1. Realtime Analyzer (Mic Input → FFT Engine Connection)

### Location: `android/src/main/java/com/realtimeaudio/AudioBufferRouter.kt`

The **AudioBufferRouter** is the core component that connects microphone input to the FFT engine:

```kotlin
interface AudioBufferRouter {
    fun routeSamples(samples: FloatArray, count: Int, timestamp: Long, processors: List<AudioProcessor>)
}

class RealtimeAudioBufferRouter : AudioBufferRouter {
    override fun routeSamples(samples: FloatArray, count: Int, timestamp: Long, processors: List<AudioProcessor>) {
        // Routes audio data to multiple processors independently
        for (processor in processors) {
            processor.processAudio(samples, actualCount, timestamp)
        }
    }
}
```

**Key Features:**
- Real-time safe (no allocations, no logging in routing methods)
- Decouples MicProcessor from FFT engine
- Routes same audio data to multiple processors independently
- Satisfies Requirement 3.3: "Audio_Callback SHALL route audio data to both Mic_Processor and FFT_Engine independently"

### Adapters Connect Components:

**MicProcessorAdapter** - Connects MicProcessor to the routing system:
```kotlin
class MicProcessorAdapter(
    private val micProcessor: MicProcessor,
    private val onLevelData: (LevelData) -> Unit
) : AudioProcessor {
    override fun processAudio(samples: FloatArray, count: Int, timestamp: Long) {
        val levelData = micProcessor.processBuffer(samples, count)
        onLevelData(levelData)
    }
}
```

**FFTProcessorAdapter** - Connects FFT engine to the routing system:
```kotlin
class FFTProcessorAdapter(
    private val fftEngine: FFTEngine,
    private val onFFTData: (FFTData) -> Unit
) : AudioProcessor {
    override fun processAudio(samples: FloatArray, count: Int, timestamp: Long) {
        fftEngine.processBuffer(samples, count)?.let { fftData ->
            onFFTData(fftData)
        }
    }
}
```

### Integration Example:
Location: `android/src/main/java/com/realtimeaudio/AudioBufferRouterIntegration.kt`

Shows how the router integrates into the audio pipeline:
```kotlin
fun processAudioWithRouter(samples: FloatArray, count: Int, timestamp: Long) {
    // REAL-TIME SAFE: No logging, no memory allocations, no I/O operations
    router.routeSamples(samples, count, timestamp, processors)
}
```

---

## 2. Refresh-Rate Limited Spectrum Output

### Location: `android/src/main/java/com/realtimeaudio/FFTEngine.kt`

The **FFTEngine** implements refresh-rate limiting to control spectrum output frequency:

```kotlin
class FFTEngine(
    private val fftSize: Int = 1024,
    private val sampleRate: Int = 48000,
    private val callbackRateHz: Int = 30,  // ← Refresh rate limiter
    private val downsampleBins: Int = -1
) {
    private var lastCallbackTime = 0L
    private val updateIntervalMs = 1000 / callbackRateHz  // ← Calculated interval
    
    fun processBuffer(samples: FloatArray, count: Int): FFTData? {
        val now = System.currentTimeMillis()
        
        // Refresh-rate limiting logic
        if (now - lastCallbackTime < updateIntervalMs) {
            return null  // Skip this frame - too soon
        }
        
        lastCallbackTime = now
        
        // Process FFT and return spectrum data
        // ...
    }
}
```

**Key Features:**
- Configurable refresh rate (default 30 Hz)
- Prevents overwhelming the JS bridge with too many updates
- Returns `null` when called too frequently
- Calculates `updateIntervalMs = 1000 / callbackRateHz`

**Spectrum Data Structure:**
```kotlin
data class FFTData(
    val magnitudes: FloatArray,      // Frequency spectrum magnitudes
    val frequencies: FloatArray,     // Corresponding frequency bins
    val timestamp: Long,             // Timestamp of the data
    val sampleRate: Int,             // Sample rate used
    val fftSize: Int                 // FFT size used
)
```

---

## 3. Bridge / Event Exposed to JS Layer

### Location: `android/src/main/java/com/realtimeaudio/RealtimeAudioAnalyzerModule.kt`

The **RealtimeAudioAnalyzerModule** is the React Native bridge that exposes the analyzer to JavaScript:

```kotlin
class RealtimeAudioAnalyzerModule(
  reactContext: ReactApplicationContext
) : NativeRealtimeAudioAnalyzerSpec(reactContext) {

  companion object {
    const val NAME = "RealtimeAudioAnalyzer"
  }

  private val engine = AudioEngine { data -> sendEvent(data) }

  // JS-exposed methods
  override fun startAnalysis(config: ReadableMap, promise: Promise)
  override fun stopAnalysis(promise: Promise)
  override fun isAnalyzing(promise: Promise)
  override fun getAnalysisConfig(promise: Promise)
  override fun setSmoothing(enabled: Boolean, factor: Double, promise: Promise)
  override fun setFftConfig(fftSize: Double, downsampleBins: Double, promise: Promise)
  override fun setTimeDataConfig(enabled: Boolean, promise: Promise)
}
```

**Event Emission to JavaScript:**
```kotlin
private fun sendEvent(data: AudioEngine.AudioData) {
    if (!reactApplicationContext.hasActiveReactInstance()) return

    fun params(): WritableMap =
      Arguments.createMap().apply {
        putDouble("timestamp", data.timestamp)
        putDouble("volume", data.rms)           // RMS level
        putDouble("peak", data.peak)            // Peak level
        putInt("sampleRate", data.sampleRate)
        putInt("fftSize", data.bufferSize)

        // Frequency spectrum data
        val freq = Arguments.createArray()
        data.fft?.forEach { freq.pushDouble(it.toDouble()) }
        putArray("frequencyData", freq)
        
        // Time-domain waveform data
        val timeArray = Arguments.createArray()
        data.timeData?.forEach { timeArray.pushDouble(it.toDouble()) }
        putArray("timeData", timeArray)
      }

    // Emit event to JavaScript
    reactApplicationContext
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit("RealtimeAudioAnalyzer:onData", params())
}
```

**JavaScript Event Listener:**
```javascript
// In JavaScript/TypeScript
import { NativeEventEmitter, NativeModules } from 'react-native';

const eventEmitter = new NativeEventEmitter(NativeModules.RealtimeAudioAnalyzer);

eventEmitter.addListener('RealtimeAudioAnalyzer:onData', (data) => {
  console.log('RMS:', data.volume);
  console.log('Peak:', data.peak);
  console.log('Frequency Data:', data.frequencyData);
  console.log('Time Data:', data.timeData);
});
```

---

## Complete Data Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                    ANDROID AUDIO PIPELINE                        │
└─────────────────────────────────────────────────────────────────┘

1. MicInputAndroid (MicInputAndroid.kt)
   └─> Captures raw PCM audio from microphone
       └─> Converts 16-bit samples to float [-1.0, 1.0]

2. AudioBufferRouter (AudioBufferRouter.kt)
   └─> Routes audio to multiple processors independently:
       ├─> MicProcessorAdapter → MicProcessor
       │   └─> Calculates RMS & peak levels
       │
       └─> FFTProcessorAdapter → FFTEngine
           └─> Performs FFT analysis (KissFFT via JNI)
               └─> Applies refresh-rate limiting (30 Hz default)

3. AudioEngine (AudioEngine.kt)
   └─> Orchestrates the pipeline
       └─> Collects data from processors
           └─> Packages into AudioData structure

4. RealtimeAudioAnalyzerModule (RealtimeAudioAnalyzerModule.kt)
   └─> React Native bridge
       └─> Emits "RealtimeAudioAnalyzer:onData" events to JavaScript
           └─> Contains: timestamp, rms, peak, frequencyData, timeData
```

---

## Verification Checklist

✅ **Realtime Analyzer**: AudioBufferRouter connects mic input to FFT engine
- Location: `AudioBufferRouter.kt`
- Real-time safe routing
- Independent processor execution

✅ **Refresh-Rate Limited Output**: FFTEngine limits spectrum updates
- Location: `FFTEngine.kt` (line ~50-60)
- Configurable rate (default 30 Hz)
- Prevents JS bridge overload

✅ **JS Bridge/Event**: RealtimeAudioAnalyzerModule exposes to JavaScript
- Location: `RealtimeAudioAnalyzerModule.kt`
- Event: `"RealtimeAudioAnalyzer:onData"`
- Data: timestamp, rms, peak, frequencyData, timeData

---

## Additional Components

### MicProcessor (MicProcessor.kt)
- Calculates RMS and peak levels
- Real-time safe (no allocations)
- Configurable smoothing

### FFTEngine (FFTEngine.kt)
- Uses KissFFT via JNI (audio-analysis-jni.cpp)
- Configurable FFT size
- Optional bin downsampling
- Hanning window function

### MicInputAndroid (MicInputAndroid.kt)
- Clean microphone capture
- No DSP processing (separation of concerns)
- Lock-free atomic callbacks
- Zero-copy optimizations

---

## Milestone 2 Status: ✅ COMPLETE

All three required components are implemented and verified:
1. ✅ Realtime analyzer connecting mic → FFT
2. ✅ Refresh-rate limited spectrum output
3. ✅ Bridge/event exposed to JS layer
