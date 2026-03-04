# iOS Native Implementation Documentation

## Overview

The iOS implementation of the Realtime Audio Analyzer provides real-time audio capture, processing, and FFT analysis capabilities through a React Native module. The implementation is built using Swift and leverages Apple's AVAudioEngine and Accelerate frameworks for high-performance audio processing.

## Architecture

### Core Components

1. **RealtimeAudioAnalyzer.swift** - Main React Native module implementation
2. **RealtimeAudioAnalyzer.m** - Objective-C bridge for React Native integration
3. **AudioAnalyzerDemoView.swift** - Native iOS SwiftUI demo interface

## Module Structure

### RealtimeAudioAnalyzer Class

The main module class that extends `RCTEventEmitter` and provides the React Native interface.

**Key Methods:**
- `startAnalysis(config:resolve:reject:)` - Starts audio analysis with configuration
- `stopAnalysis(resolve:reject:)` - Stops audio analysis
- `isAnalyzing(resolve:reject:)` - Returns current analysis state
- `getAnalysisConfig(resolve:reject:)` - Returns current configuration
- `setSmoothing(enabled:factor:resolve:reject:)` - Configures audio smoothing
- `setFftConfig(fftSize:downsampleBins:resolve:reject:)` - Configures FFT parameters
- `setTimeDataConfig(enabled:resolve:reject:)` - Configures time domain data export

**Legacy Aliases:**
- `start()`, `stop()`, `isRunning()` - Backward compatibility methods

**Debug Methods:**
- `enableDebugLogging()`, `disableDebugLogging()` - Control detailed logging

## Audio Processing Pipeline

### 1. Audio Session Configuration
- Uses `AVAudioSession` with `.playAndRecord` category
- Configured for `.voiceChat` mode with Bluetooth HFP support
- Automatic sample rate and buffer duration preferences
- Proper session activation and deactivation handling

### 2. Audio Engine Setup
- Utilizes `AVAudioEngine` for low-latency audio capture
- Installs audio tap on input node for real-time processing
- Hardware format validation and compatibility checking
- Configurable buffer sizes and sample rates

### 3. Real-time Audio Processing
- High-performance processing using Apple's Accelerate framework
- Automatic mono downmixing from stereo input
- Real-time RMS and peak level calculation using vDSP functions
- Configurable smoothing with linear interpolation

### 4. FFT Analysis
- Native FFT implementation using vDSP_DFT (Discrete Fourier Transform)
- Hann windowing for improved frequency resolution
- Power-of-2 FFT sizes for optimal performance
- Magnitude calculation and normalization
- Optional downsampling for reduced data output

## Configuration Parameters

### Audio Configuration
- `fftSize` - FFT size (64-16384, power of 2 recommended)
- `sampleRate` - Target sample rate (8000-96000 Hz)
- `bufferSize` - Audio buffer size (256-8192 samples)
- `callbackRateHz` - Event emission rate (1-120 Hz)
- `windowFunction` - Window function type (currently "hanning")
- `enableTimeData` - Enable/disable time domain data export (default: true)

### Processing Configuration
- `smoothing` - Smoothing factor (0.0-1.0)
- `smoothingEnabled` - Enable/disable smoothing
- `emitFft` - Enable/disable FFT computation
- `downsampleBins` - FFT output downsampling (-1 for disabled)

## Data Output Format

The processed audio data is emitted as events containing:
```swift
[
    "timestamp": Double,        // Timestamp in milliseconds
    "rms": Float,              // RMS level (0.0-1.0)
    "peak": Float,             // Peak level (0.0-1.0)
    "volume": Float,           // Alias for RMS
    "fft": [Float],            // FFT magnitude data (optional)
    "frequencyData": [Float],   // Alias for FFT
    "timeData": [Float],       // Time domain PCM samples (optional)
    "sampleRate": Double,      // Actual sample rate
    "bufferSize": Int,         // Buffer size used
    "channelCount": Int        // Number of audio channels
]
```

### Time Domain Data (PCM Buffer Access)
When `enableTimeData` is set to `true` (default), the `timeData` field contains the raw PCM audio samples as floating-point values in the range [-1.0, 1.0]. This provides continuous access to the time domain audio data for applications that need raw audio samples.

**Configuration:**
- Enable/disable via `enableTimeData` in the analysis configuration
- Can be toggled at runtime using `setTimeDataConfig(enabled)`
- When disabled, `timeData` will be an empty array to save memory and processing

## PCM Buffer Access Implementation

### Overview

The iOS implementation provides continuous access to raw PCM audio samples through the `timeData` field using Apple's high-performance AVAudioEngine and Accelerate frameworks. This feature captures normalized floating-point audio samples in real-time, enabling advanced audio analysis, waveform visualization, and custom signal processing.

### Technical Implementation

#### Audio Engine Architecture

1. **AVAudioEngine Setup**: Uses `AVAudioEngine` with `AVAudioPCMBuffer` for low-latency capture
2. **Audio Session Configuration**: Optimized for `.playAndRecord` with `.voiceChat` mode
3. **Hardware Format Adaptation**: Automatically adapts to device capabilities
4. **Real-time Processing**: Audio tap installed on input node for immediate processing

#### Code Flow

```swift
// In RealtimeAudioAnalyzer.processAudio()
private func processAudio(buffer: AVAudioPCMBuffer, time: AVAudioTime) {
    guard let channelData = buffer.floatChannelData else { return }
    
    let frameCount = Int(buffer.frameLength)
    let channelCount = Int(buffer.format.channelCount)
    
    // Downmix to mono and store in windowedInput
    let monoCount = min(frameCount, windowedInput.count)
    if channelCount == 1 {
        let src = channelData[0]
        for i in 0..<monoCount { windowedInput[i] = src[i] }
    } else {
        let l = channelData[0]
        let r = channelData[1]
        for i in 0..<monoCount { windowedInput[i] = (l[i] + r[i]) * 0.5 }
    }
    
    // Store time domain data before windowing (if requested)
    var timeData: [Float] = []
    if emitTimeData {
        timeData = Array(windowedInput[0..<monoCount])
    }
    
    // Continue with RMS, Peak, and FFT processing...
    
    let payload: [String: Any] = [
        "timeData": timeData,  // Raw PCM samples
        "rms": rms,
        "peak": peak,
        // ... other data
    ]
}
```

### Configuration Options

#### Initial Configuration

```swift
// Enable time domain data during startup
let config: [String: Any] = [
    "fftSize": 1024,
    "sampleRate": 48000,
    "enableTimeData": true,  // Enable PCM buffer access
    "smoothing": 0.8
]

analyzer.startAnalysis(config: config, resolve: { _ in
    print("Analysis started with time domain data")
}, reject: { _, message, _ in
    print("Error: \(message)")
})
```

#### Runtime Configuration

```swift
// Toggle time domain data export during analysis
analyzer.setTimeDataConfig(enabled: true, resolve: { _ in
    print("Time domain data enabled")
}, reject: { _, message, _ in
    print("Error: \(message)")
})

// Disable for performance optimization
analyzer.setTimeDataConfig(enabled: false, resolve: { _ in
    print("Time domain data disabled")
}, reject: { _, message, _ in
    print("Error: \(message)")
})
```

### Data Format Specifications

#### Event Payload Structure

```swift
let payload: [String: Any] = [
    "timestamp": Double,        // Event timestamp in milliseconds
    "rms": Float,              // RMS level [0.0-1.0]
    "peak": Float,             // Peak level [0.0-1.0]
    "volume": Float,           // Alias for RMS
    "fft": [Float],            // FFT magnitude data (optional)
    "frequencyData": [Float],   // Alias for FFT
    "timeData": [Float],       // PCM samples [-1.0, 1.0] (optional)
    "sampleRate": Double,      // Actual sample rate (Hz)
    "bufferSize": Int,         // Number of samples in buffer
    "channelCount": Int        // Number of audio channels
]
```

#### Time Domain Data Properties

- **Type**: `[Float]` (empty array when disabled)
- **Range**: [-1.0, 1.0] representing normalized PCM amplitude
- **Length**: Equals buffer frame count (typically 1024 samples)
- **Frequency**: Updated at `callbackRateHz` (default: 30 Hz)
- **Format**: Mono (stereo automatically downmixed using `(L + R) * 0.5`)
- **Precision**: 32-bit floating-point from Core Audio

### Performance Characteristics

#### Memory Usage

- **Enabled**: Additional ~4KB per buffer (1024 samples × 4 bytes/float)
- **Disabled**: Empty array allocation (~16 bytes overhead)
- **Optimization**: Uses `Array(windowedInput[0..<monoCount])` for efficient copying

#### Processing Overhead

- **Copy Cost**: Leverages Swift's optimized array operations
- **Accelerate Integration**: Benefits from vectorized operations in vDSP
- **Thread Performance**: Runs on high-priority audio callback thread

#### Optimization Strategies

```swift
// Disable when not needed
analyzer.setTimeDataConfig(enabled: false)

// Use smaller buffer sizes
let config = [
    "bufferSize": 512,        // Smaller buffer = less data
    "enableTimeData": true
]

// Reduce callback frequency
let config = [
    "callbackRateHz": 15,     // Lower frequency = less CPU
    "enableTimeData": true
]
```

### Advanced Features

#### Hardware Format Validation

```swift
// Automatic hardware format validation
private func startEngine(resolve: @escaping RCTPromiseResolveBlock,
                        reject: @escaping RCTPromiseRejectBlock) {
    let inputNode = engine.inputNode
    let hardwareFormat = inputNode.inputFormat(forBus: bus)
    
    // Validate hardware format
    if hardwareFormat.sampleRate == 0 {
        reject("E_INVALID_HARDWARE_FORMAT", "Invalid sample rate", nil)
        return
    }
    
    if hardwareFormat.channelCount == 0 {
        reject("E_INVALID_HARDWARE_FORMAT", "Invalid channel count", nil)
        return
    }
    
    // Install tap with validated format
    inputNode.installTap(onBus: bus, bufferSize: bufferSize, format: hardwareFormat) { 
        [weak self] buffer, time in
        self?.processAudio(buffer: buffer, time: time)
    }
}
```

#### Accelerate Framework Integration

```swift
// High-performance audio processing using vDSP
private func processAudio(buffer: AVAudioPCMBuffer, time: AVAudioTime) {
    // ... time domain data capture ...
    
    // RMS calculation using Accelerate
    var rms: Float = 0
    windowedInput.withUnsafeBufferPointer { ptr in
        vDSP_rmsqv(ptr.baseAddress!, 1, &rms, vDSP_Length(monoCount))
    }
    
    // Peak calculation using Accelerate
    var peak: Float = 0
    windowedInput.withUnsafeBufferPointer { ptr in
        vDSP_maxmgv(ptr.baseAddress!, 1, &peak, vDSP_Length(monoCount))
    }
    
    // FFT processing using vDSP_DFT
    if emitFft, let setup = fftSetup {
        vDSP_DFT_Execute(setup, windowedInput, zerosImag, &fftReal, &fftImag)
        
        // Magnitude calculation
        magnitudes.withUnsafeMutableBufferPointer { magPtr in
            fftReal.withUnsafeMutableBufferPointer { realPtr in
                fftImag.withUnsafeMutableBufferPointer { imagPtr in
                    var split = DSPSplitComplex(realp: realPtr.baseAddress!, 
                                              imagp: imagPtr.baseAddress!)
                    vDSP_zvabs(&split, 1, magPtr.baseAddress!, 1, vDSP_Length(n / 2))
                }
            }
        }
    }
}
```

### Error Handling and Validation

#### Parameter Validation

```swift
private func validateConfigParameter(_ config: NSDictionary?) -> (isValid: Bool, error: String?) {
    guard let config = config else {
        return (false, "Configuration parameter cannot be nil")
    }
    
    // Validate enableTimeData if provided
    if let enableTimeData = config["enableTimeData"] as? Bool {
        // Boolean values are always valid - no additional validation needed
    }
    
    // ... other validations ...
    
    return (true, nil)
}
```

#### Audio Session Error Handling

```swift
private func handleAudioEngineError(_ error: Error, operation: String) -> (code: String, message: String) {
    let nsError = error as NSError
    
    switch nsError.code {
    case AVAudioSession.ErrorCode.cannotStartRecording.rawValue:
        return ("E_AUDIO_SESSION_RECORD_FAILED", 
                "Cannot start recording for \(operation): \(error.localizedDescription)")
    case AVAudioSession.ErrorCode.resourceNotAvailable.rawValue:
        return ("E_AUDIO_RESOURCE_UNAVAILABLE", 
                "Audio resource not available for \(operation): \(error.localizedDescription)")
    default:
        return ("E_UNKNOWN_AUDIO_ERROR", 
                "Unknown audio error for \(operation): \(error.localizedDescription)")
    }
}
```

### Integration Examples

#### Native iOS Integration

```swift
// Native iOS usage with NotificationCenter
class AudioProcessor {
    private var eventSubscription: NSObjectProtocol?
    
    func startListening() {
        eventSubscription = NotificationCenter.default.addObserver(
            forName: NSNotification.Name("RealtimeAudioAnalyzer:onData"),
            object: nil,
            queue: .main
        ) { [weak self] notification in
            guard let data = notification.userInfo else { return }
            self?.processAudioData(data)
        }
    }
    
    private func processAudioData(_ data: [AnyHashable: Any]) {
        if let timeData = data["timeData"] as? [Float], !timeData.isEmpty {
            // Process raw PCM samples
            let peak = timeData.map(abs).max() ?? 0
            let rms = sqrt(timeData.reduce(0) { $0 + $1 * $1 } / Float(timeData.count))
            
            print("Native PCM - Peak: \(peak), RMS: \(rms)")
        }
    }
}
```

#### SwiftUI Integration

```swift
// SwiftUI demo with time domain visualization
struct AudioWaveformView: View {
    @State private var waveformPoints: [CGPoint] = []
    private let analyzer = RealtimeAudioAnalyzer()
    
    var body: some View {
        Canvas { context, size in
            let path = Path { path in
                if !waveformPoints.isEmpty {
                    path.move(to: waveformPoints[0])
                    for point in waveformPoints.dropFirst() {
                        path.addLine(to: point)
                    }
                }
            }
            context.stroke(path, with: .color(.blue), lineWidth: 1)
        }
        .onAppear {
            startAudioAnalysis()
        }
    }
    
    private func startAudioAnalysis() {
        let config: NSDictionary = [
            "enableTimeData": true,
            "fftSize": 1024,
            "callbackRateHz": 60  // Higher rate for smooth visualization
        ]
        
        analyzer.startAnalysis(config: config, resolve: { _ in
            print("Analysis started")
        }, reject: { _, message, _ in
            print("Error: \(message ?? "Unknown")")
        })
        
        // Listen for audio data via NotificationCenter
        NotificationCenter.default.addObserver(
            forName: NSNotification.Name("RealtimeAudioAnalyzer:onData"),
            object: nil,
            queue: .main
        ) { notification in
            if let data = notification.userInfo,
               let timeData = data["timeData"] as? [Float],
               !timeData.isEmpty {
                updateWaveform(timeData)
            }
        }
    }
    
    private func updateWaveform(_ samples: [Float]) {
        let width: CGFloat = 300
        let height: CGFloat = 200
        let centerY = height / 2
        
        waveformPoints = samples.enumerated().map { index, sample in
            let x = CGFloat(index) / CGFloat(samples.count) * width
            let y = centerY + CGFloat(sample) * (height / 4)  // Scale amplitude
            return CGPoint(x: x, y: y)
        }
    }
}
```

### Best Practices

#### Performance Optimization

1. **Conditional Processing**: Only enable time data when actively needed
2. **Buffer Size Management**: Use appropriate buffer sizes for your use case
3. **Memory Monitoring**: Watch for retain cycles in Swift closures
4. **Thread Safety**: Avoid blocking operations in audio callbacks

#### Code Quality

1. **Optional Handling**: Always safely unwrap optional time data
2. **Array Bounds**: Validate array lengths before processing
3. **Error Handling**: Implement comprehensive error handling
4. **Resource Management**: Ensure proper cleanup of audio resources

#### Production Considerations

1. **Feature Toggles**: Allow disabling time data in production builds
2. **Performance Monitoring**: Track memory and CPU usage with Instruments
3. **User Experience**: Consider battery impact and thermal management
4. **Accessibility**: Ensure audio features work with accessibility settings

### Debugging and Profiling

#### Instruments Integration

```swift
// Add signposts for performance profiling
import os.signpost

private static let audioLog = OSLog(subsystem: "com.yourapp.audio", category: "processing")

private func processAudio(buffer: AVAudioPCMBuffer, time: AVAudioTime) {
    os_signpost(.begin, log: Self.audioLog, name: "ProcessAudio")
    defer { os_signpost(.end, log: Self.audioLog, name: "ProcessAudio") }
    
    // ... processing code ...
    
    if emitTimeData {
        os_signpost(.begin, log: Self.audioLog, name: "CopyTimeData")
        timeData = Array(windowedInput[0..<monoCount])
        os_signpost(.end, log: Self.audioLog, name: "CopyTimeData")
    }
}
```

#### Debug Logging

```swift
// Enhanced debug logging for time domain data
private func logTimeDataStats(_ timeData: [Float]) {
    guard debugLoggingEnabled else { return }
    
    let min = timeData.min() ?? 0
    let max = timeData.max() ?? 0
    let mean = timeData.reduce(0, +) / Float(timeData.count)
    let rms = sqrt(timeData.reduce(0) { $0 + $1 * $1 } / Float(timeData.count))
    
    os_log("TimeData - Length: %d, Min: %.4f, Max: %.4f, Mean: %.4f, RMS: %.4f", 
           log: Self.logger, type: .debug, 
           timeData.count, min, max, mean, rms)
}

## Error Handling and Validation

### Comprehensive Parameter Validation
- Range checking for all configuration parameters
- Power-of-2 validation for FFT sizes (with warnings)
- Audio session compatibility verification
- Hardware format validation

### Detailed Error Reporting
The implementation provides specific error codes for different failure scenarios:

**Permission Errors:**
- `E_PERMISSION_DENIED` - Microphone access denied

**Configuration Errors:**
- `E_INVALID_CONFIG` - Invalid configuration parameters
- `E_INVALID_PARAMETER` - Invalid method parameters

**Audio System Errors:**
- `E_AUDIO_SESSION_START_FAILED` - Audio session start failure
- `E_AUDIO_SESSION_RECORD_FAILED` - Recording permission issues
- `E_AUDIO_RESOURCE_UNAVAILABLE` - Audio hardware unavailable
- `E_AUDIO_ENGINE_ERROR` - AVAudioEngine specific errors

### Advanced Error Context
Each error includes:
- Specific error codes for programmatic handling
- Detailed error messages for debugging
- Original system error information
- Operation context (what was being attempted)

## Performance Optimizations

### Memory Management
- Pre-allocated buffers to avoid runtime allocation
- Efficient buffer reuse strategies
- Automatic cleanup of native resources
- vDSP-optimized operations for maximum performance

### Processing Efficiency
- Rate-limited callback emissions
- Hardware-optimized audio formats
- Power-of-2 FFT sizes for optimal performance
- Vectorized operations using Accelerate framework

### Thread Safety
- Main queue setup configuration
- Background processing queue for audio operations
- Thread-safe state management
- Proper cleanup on module deallocation

## Debug and Logging Features

### Comprehensive Logging System
- OSLog integration for system-level logging
- Method call and result tracking
- Parameter validation logging
- Performance monitoring capabilities

### Debug Controls
```swift
// Enable detailed logging
analyzer.enableDebugLogging()

// Disable logging for production
analyzer.disableDebugLogging()
```

## Native iOS Integration

### SwiftUI Demo Interface
The included `AudioAnalyzerDemoView` provides:
- Real-time audio level visualization
- Start/stop controls
- Status indicators
- Error display
- Native iOS integration example

### NotificationCenter Integration
- Dual event emission (React Native + NotificationCenter)
- Native iOS app integration support
- Cross-platform event handling

## Usage Examples

### Basic Configuration
```swift
let config: [String: Any] = [
    "fftSize": 1024,
    "sampleRate": 48000,
    "smoothing": 0.8,
    "windowFunction": "hanning"
]

analyzer.startAnalysis(config: config, resolve: { _ in
    print("Analysis started")
}, reject: { code, message, error in
    print("Error: \(message)")
})
```

### Advanced Configuration
```swift
// Configure smoothing
analyzer.setSmoothing(enabled: true, factor: 0.5, resolve: { _ in
    print("Smoothing configured")
}, reject: { _, message, _ in
    print("Error: \(message)")
})

// Configure FFT
analyzer.setFftConfig(fftSize: 2048, downsampleBins: 512, resolve: { _ in
    print("FFT configured")
}, reject: { _, message, _ in
    print("Error: \(message)")
})

// Configure time domain data export
analyzer.setTimeDataConfig(enabled: false, resolve: { _ in
    print("Time data export disabled")
}, reject: { _, message, _ in
    print("Error: \(message)")
})
```

## Framework Dependencies

### Required Frameworks
- **AVFoundation** - Audio session and engine management
- **Accelerate** - High-performance DSP operations
- **React** - React Native bridge integration
- **os.log** - System logging capabilities

### System Requirements
- iOS 11.0+ (for AVAudioEngine features)
- iOS 13.0+ (for SwiftUI demo components)
- Device with microphone capability
- Microphone usage permissions

## Build Configuration

### Objective-C Bridge
The `RealtimeAudioAnalyzer.m` file provides the necessary bridge declarations:
- Method exports using `RCT_EXTERN_METHOD`
- Promise-based API integration
- Parameter type mapping
- Module registration

### Module Registration
- Automatic module discovery via React Native bridge
- TurboModule compatibility
- Event emitter capabilities
- Constants export for configuration

## Best Practices

### Performance Guidelines
- Use power-of-2 FFT sizes when possible
- Configure appropriate callback rates for your use case
- Enable smoothing for stable UI updates
- Consider downsampling for reduced data transmission

### Error Handling
- Always handle promise rejections
- Validate configuration parameters before starting
- Monitor audio session interruptions
- Implement proper cleanup procedures

### Memory Management
- Stop analysis when not needed
- Avoid frequent start/stop cycles
- Monitor memory usage in long-running applications
- Use appropriate buffer sizes for your hardware

## PCM Buffer Access Summary

The iOS implementation now provides comprehensive PCM buffer access alongside existing audio analysis features:

### Core Features
- **Real-time PCM Access**: Continuous streaming of normalized audio samples using AVAudioEngine
- **High Performance**: Leverages Apple's Accelerate framework for optimal processing
- **Configurable**: Runtime enable/disable with comprehensive parameter validation
- **Hardware Optimized**: Automatic adaptation to device audio capabilities
- **Memory Efficient**: Optional feature with minimal overhead when disabled

### Key Benefits
- **Native Integration**: Full SwiftUI and UIKit compatibility
- **Waveform Visualization**: Direct access to time domain data for real-time rendering
- **Custom Analysis**: Raw samples enable advanced signal processing with vDSP
- **Low Latency**: Optimized audio callback processing with minimal delay
- **Cross-Platform**: Consistent API and behavior with Android implementation
- **Production Ready**: Comprehensive error handling and performance monitoring

### Integration Points
- **React Native Bridge**: Seamless JavaScript/TypeScript integration
- **Native iOS**: Direct Swift/Objective-C access for native applications
- **Core Audio**: Full compatibility with existing Core Audio workflows
- **Accelerate Framework**: Optimized DSP operations using Apple's vectorized libraries
- **NotificationCenter**: Native iOS event distribution for multi-component apps

### Advanced Features
- **Hardware Format Validation**: Automatic detection and adaptation to device capabilities
- **Audio Session Management**: Intelligent handling of audio interruptions and route changes
- **Performance Profiling**: Built-in Instruments integration for optimization
- **Debug Logging**: Comprehensive logging system with configurable verbosity levels

The PCM buffer access feature maintains backward compatibility while providing powerful new capabilities for professional audio applications on iOS.