import Foundation
import AVFoundation

// MARK: - Protocol Definitions

/// Protocol for audio processors that can receive audio data
protocol AudioProcessor {
    /// Process audio samples with timestamp
    /// - Parameters:
    ///   - samples: Pointer to audio samples
    ///   - count: Number of samples
    ///   - timestamp: Timestamp of the audio data
    func processAudio(_ samples: UnsafePointer<Float>, count: Int, timestamp: TimeInterval)
}

/// Protocol for routing audio buffers to multiple processors
protocol AudioBufferRouter {
    /// Route audio buffer to registered processors
    /// - Parameters:
    ///   - buffer: Audio buffer to route
    ///   - processors: Array of processors to receive the data
    func routeBuffer(_ buffer: AVAudioPCMBuffer, to processors: [AudioProcessor])
    
    /// Route raw audio samples to registered processors
    /// - Parameters:
    ///   - samples: Pointer to audio samples
    ///   - count: Number of samples
    ///   - timestamp: Timestamp of the audio data
    ///   - processors: Array of processors to receive the data
    func routeSamples(_ samples: UnsafePointer<Float>, count: Int, timestamp: TimeInterval, to processors: [AudioProcessor])
}

// MARK: - Implementation

/// Real-time safe audio buffer router implementation
/// Routes audio data to multiple processors without introducing coupling
/// No memory allocations or logging in routing methods
class RealtimeAudioBufferRouter: AudioBufferRouter {
    
    // MARK: - AudioBufferRouter Protocol Implementation
    
    func routeBuffer(_ buffer: AVAudioPCMBuffer, to processors: [AudioProcessor]) {
        // Early return for invalid buffer - no logging to maintain real-time safety
        guard let channelData = buffer.floatChannelData,
              buffer.frameLength > 0,
              buffer.format.channelCount > 0 else {
            return
        }
        
        let frameCount = Int(buffer.frameLength)
        let channelCount = Int(buffer.format.channelCount)
        let timestamp = getCurrentTimestamp()
        
        // Route to each processor independently
        // Each processor receives the same data but processes it independently
        for processor in processors {
            // Route first channel (mono or left channel of stereo)
            processor.processAudio(channelData[0], count: frameCount, timestamp: timestamp)
        }
    }
    
    func routeSamples(_ samples: UnsafePointer<Float>, count: Int, timestamp: TimeInterval, to processors: [AudioProcessor]) {
        // Early return for invalid input - no logging to maintain real-time safety
        guard count > 0 else {
            return
        }
        
        // Route to each processor independently
        // Each processor receives the same data but processes it independently
        for processor in processors {
            processor.processAudio(samples, count: count, timestamp: timestamp)
        }
    }
    
    // MARK: - Private Helpers
    
    /// Get current timestamp in a real-time safe manner
    /// Uses mach_absolute_time for high precision without system calls
    private func getCurrentTimestamp() -> TimeInterval {
        let now = mach_absolute_time()
        var timebase = mach_timebase_info()
        mach_timebase_info(&timebase)
        let nanoseconds = now * UInt64(timebase.numer) / UInt64(timebase.denom)
        return TimeInterval(nanoseconds) / 1_000_000_000.0
    }
}

// MARK: - Adapter Classes

/// Adapter to make MicProcessor compatible with AudioProcessor protocol
class MicProcessorAdapter: AudioProcessor {
    private let micProcessor: MicProcessor
    private let onLevelData: (LevelData) -> Void
    
    init(micProcessor: MicProcessor, onLevelData: @escaping (LevelData) -> Void) {
        self.micProcessor = micProcessor
        self.onLevelData = onLevelData
    }
    
    func processAudio(_ samples: UnsafePointer<Float>, count: Int, timestamp: TimeInterval) {
        let levelData = micProcessor.processBuffer(samples, count: count)
        onLevelData(levelData)
    }
}

/// Adapter for FFT processing using the decoupled FFT engine
class FFTProcessorAdapter: AudioProcessor {
    private let fftEngine: FFTEngine
    private let onFFTData: (FFTData) -> Void
    
    init(fftEngine: FFTEngine, onFFTData: @escaping (FFTData) -> Void) {
        self.fftEngine = fftEngine
        self.onFFTData = onFFTData
    }
    
    func processAudio(_ samples: UnsafePointer<Float>, count: Int, timestamp: TimeInterval) {
        // Process audio through the decoupled FFT engine
        if let fftData = fftEngine.processBuffer(samples, count: count) {
            onFFTData(fftData)
        }
    }
}