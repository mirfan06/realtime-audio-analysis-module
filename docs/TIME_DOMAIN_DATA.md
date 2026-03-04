# Time Domain Data (PCM Buffer Access)

This document describes the continuous PCM buffer access feature that provides real-time access to raw audio samples.

## Overview

The Realtime Audio Analyzer now supports continuous PCM buffer access through the `timeData` field in audio analysis events. This feature provides direct access to the raw audio samples in the time domain, enabling applications that need to process or analyze the original audio waveform.

## Features

- **Continuous Access**: Real-time streaming of PCM audio samples
- **Configurable**: Can be enabled/disabled for performance optimization
- **Cross-Platform**: Available on both Android and iOS
- **High Performance**: Optimized for minimal memory allocation and processing overhead
- **Backward Compatible**: Existing applications continue to work without changes

## Configuration

### Initial Configuration

Enable time domain data when starting analysis:

```javascript
import RealtimeAudioAnalyzer from 'react-native-realtime-audio-analysis';

await RealtimeAudioAnalyzer.startAnalysis({
  fftSize: 1024,
  sampleRate: 44100,
  enableTimeData: true,  // Enable time domain data (default: true)
  smoothing: 0.8
});
```

### Runtime Configuration

Toggle time domain data export during analysis:

```javascript
// Disable time domain data to save processing
await RealtimeAudioAnalyzer.setTimeDataConfig(false);

// Re-enable time domain data
await RealtimeAudioAnalyzer.setTimeDataConfig(true);
```

## Data Format

### Event Structure

```javascript
{
  timestamp: 1234567890,           // Event timestamp (ms)
  rms: 0.1234,                    // RMS level (0.0-1.0)
  peak: 0.5678,                   // Peak level (0.0-1.0)
  volume: 0.1234,                 // Alias for RMS
  frequencyData: [0.1, 0.2, ...], // FFT magnitude spectrum
  timeData: [-0.1, 0.2, -0.3, ...], // Time domain PCM samples
  sampleRate: 44100,              // Sample rate (Hz)
  bufferSize: 1024,               // Buffer size (samples)
  channelCount: 1                 // Number of channels (iOS only)
}
```

### Time Domain Data

- **Type**: Array of floating-point numbers
- **Range**: [-1.0, 1.0] representing normalized PCM samples
- **Length**: Equals the buffer size (typically 1024 samples)
- **Rate**: Updated at the configured callback rate (default: 30 Hz)
- **Format**: Mono (stereo input is automatically downmixed)

## Usage Examples

### Basic Time Domain Processing

```javascript
import RealtimeAudioAnalyzer from 'react-native-realtime-audio-analysis';

// Start analysis with time domain data enabled
await RealtimeAudioAnalyzer.startAnalysis({
  enableTimeData: true,
  fftSize: 1024
});

// Listen for audio data
const subscription = RealtimeAudioAnalyzer.onData((data) => {
  if (data.timeData && data.timeData.length > 0) {
    // Process raw PCM samples
    const samples = data.timeData;
    
    // Calculate custom metrics
    const mean = samples.reduce((sum, val) => sum + val, 0) / samples.length;
    const variance = samples.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / samples.length;
    const stdDev = Math.sqrt(variance);
    
    console.log(`Mean: ${mean.toFixed(4)}, Std Dev: ${stdDev.toFixed(4)}`);
  }
});
```

### Waveform Visualization

```javascript
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';

const WaveformVisualizer = () => {
  const [waveformData, setWaveformData] = useState([]);

  useEffect(() => {
    const subscription = RealtimeAudioAnalyzer.onData((data) => {
      if (data.timeData) {
        // Convert time domain data to SVG points
        const points = data.timeData.map((sample, index) => {
          const x = (index / data.timeData.length) * 300; // Scale to 300px width
          const y = 100 + (sample * 50); // Center at 100px, scale amplitude
          return `${x},${y}`;
        }).join(' ');
        
        setWaveformData(points);
      }
    });

    return () => subscription.remove();
  }, []);

  return (
    <View>
      <Svg height="200" width="300">
        <Polyline
          points={waveformData}
          fill="none"
          stroke="blue"
          strokeWidth="1"
        />
      </Svg>
    </View>
  );
};
```

### Audio Feature Extraction

```javascript
// Extract audio features from time domain data
const extractFeatures = (timeData) => {
  if (!timeData || timeData.length === 0) return null;

  // Zero crossing rate
  let zeroCrossings = 0;
  for (let i = 1; i < timeData.length; i++) {
    if ((timeData[i] >= 0) !== (timeData[i - 1] >= 0)) {
      zeroCrossings++;
    }
  }
  const zeroCrossingRate = zeroCrossings / timeData.length;

  // Spectral centroid (requires FFT, but can be approximated)
  const energy = timeData.reduce((sum, val) => sum + val * val, 0);
  
  // Peak-to-average ratio
  const peak = Math.max(...timeData.map(Math.abs));
  const average = timeData.reduce((sum, val) => sum + Math.abs(val), 0) / timeData.length;
  const peakToAverage = average > 0 ? peak / average : 0;

  return {
    zeroCrossingRate,
    energy,
    peakToAverage,
    length: timeData.length
  };
};

// Usage in event handler
RealtimeAudioAnalyzer.onData((data) => {
  const features = extractFeatures(data.timeData);
  if (features) {
    console.log('Audio Features:', features);
  }
});
```

## Performance Considerations

### Memory Usage

- **Enabled**: Additional ~4KB per buffer (1024 samples × 4 bytes/float)
- **Disabled**: No additional memory allocation
- **Recommendation**: Disable when not needed to optimize performance

### Processing Overhead

- **Minimal Impact**: Time domain data is extracted during normal processing
- **No Additional DSP**: Raw samples are copied without additional computation
- **Network Transfer**: Consider data transmission costs for remote processing

### Optimization Tips

```javascript
// Disable time domain data when only frequency analysis is needed
await RealtimeAudioAnalyzer.startAnalysis({
  enableTimeData: false,  // Save memory and processing
  fftSize: 512           // Smaller FFT for faster updates
});

// Use lower callback rates for less frequent updates
await RealtimeAudioAnalyzer.startAnalysis({
  enableTimeData: true,
  callbackRateHz: 15     // Reduce from default 30 Hz
});

// Toggle time domain data based on application state
const onScreenFocus = async () => {
  await RealtimeAudioAnalyzer.setTimeDataConfig(true);
};

const onScreenBlur = async () => {
  await RealtimeAudioAnalyzer.setTimeDataConfig(false);
};
```

## Platform-Specific Details

### Android Implementation

- **Source**: `AudioEngine.kt` processes raw `AudioRecord` data
- **Format**: 16-bit PCM converted to float [-1.0, 1.0]
- **Threading**: Processed on high-priority background thread
- **Memory**: Uses pre-allocated buffers for efficiency

### iOS Implementation

- **Source**: `AVAudioEngine` with `AVAudioPCMBuffer`
- **Format**: Native float samples from Core Audio
- **Threading**: Processed on audio callback thread
- **Memory**: Uses Accelerate framework for optimal performance

## Troubleshooting

### Empty Time Data Array

**Problem**: `timeData` is empty or undefined
**Solutions**:
- Ensure `enableTimeData: true` in configuration
- Check that analysis is actually running
- Verify microphone permissions are granted

### Performance Issues

**Problem**: App becomes slow or unresponsive
**Solutions**:
- Disable time domain data: `setTimeDataConfig(false)`
- Reduce callback rate: lower `callbackRateHz` value
- Use smaller buffer sizes for less data per callback

### Memory Warnings

**Problem**: Memory usage increases over time
**Solutions**:
- Ensure proper cleanup of event subscriptions
- Disable time domain data when not actively used
- Monitor for memory leaks in processing code

## API Reference

### Configuration Options

```typescript
interface AnalysisConfig {
  enableTimeData?: boolean;  // Enable time domain data export (default: true)
  fftSize?: number;         // Buffer size affects timeData length
  sampleRate?: number;      // Sample rate for time domain data
  // ... other options
}
```

### Methods

```typescript
// Configure time domain data export
setTimeDataConfig(enabled: boolean): Promise<void>

// Start analysis with time domain data
startAnalysis(config: AnalysisConfig): Promise<void>
```

### Event Data

```typescript
interface AudioAnalysisEvent {
  timeData: number[];       // Time domain PCM samples [-1.0, 1.0]
  frequencyData: number[];  // FFT magnitude spectrum [0.0, 1.0]
  rms: number;             // RMS level [0.0, 1.0]
  peak: number;            // Peak level [0.0, 1.0]
  timestamp: number;       // Event timestamp (ms)
  sampleRate: number;      // Sample rate (Hz)
  bufferSize: number;      // Buffer size (samples)
}
```

## Migration Guide

### From Previous Versions

Existing code continues to work without changes. The `timeData` field was previously empty and is now populated when enabled.

**Before**:
```javascript
RealtimeAudioAnalyzer.onData((data) => {
  // data.timeData was always empty []
  console.log(data.frequencyData); // Only frequency data available
});
```

**After**:
```javascript
RealtimeAudioAnalyzer.onData((data) => {
  // data.timeData now contains PCM samples (when enabled)
  console.log(data.timeData);      // Raw audio samples
  console.log(data.frequencyData); // Frequency data still available
});
```

### Enabling Time Domain Data

Add the configuration option to enable time domain data:

```javascript
// Old configuration
await RealtimeAudioAnalyzer.startAnalysis({
  fftSize: 1024,
  sampleRate: 44100
});

// New configuration with time domain data
await RealtimeAudioAnalyzer.startAnalysis({
  fftSize: 1024,
  sampleRate: 44100,
  enableTimeData: true  // Add this line
});
```

## Best Practices

1. **Enable Only When Needed**: Time domain data adds memory and processing overhead
2. **Process Efficiently**: Use optimized algorithms for time domain analysis
3. **Clean Up Subscriptions**: Always remove event listeners to prevent memory leaks
4. **Monitor Performance**: Watch for performance impacts in production apps
5. **Consider Data Size**: Time domain data can be large for network transmission
6. **Use Appropriate Buffer Sizes**: Larger buffers = more data per callback

## Examples

See the complete examples in:
- `examples/TimeDataExample.js` - JavaScript implementation
- `examples/TimeDataExample.tsx` - TypeScript implementation

These examples demonstrate:
- Basic time domain data access
- Real-time statistics calculation
- Performance optimization techniques
- Error handling and edge cases