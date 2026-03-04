import Foundation
import AVFoundation

// MARK: - Integration Example
// This file demonstrates how AudioBufferRouter would be integrated into the existing audio processing pipeline

/// Example integration of AudioBufferRouter with existing RealtimeAudioAnalyzer
/// This shows how the router decouples audio data distribution from processing logic
class AudioBufferRouterIntegrationExample {
    
    // MARK: - Components
    
    private let router = RealtimeAudioBufferRouter()
    private let micProcessor = RealtimeMicProcessor()
    private let fftEngine = RealtimeFFTEngine()
    private var processors: [AudioProcessor] = []
    
    // MARK: - Configuration
    
    private var onLevelData: ((LevelData) -> Void)?
    private var onFFTData: ((FFTData) -> Void)?
    
    // MARK: - Initialization
    
    init() {
        setupProcessors()
    }
    
    // MARK: - Setup
    
    private func setupProcessors() {
        // Create MicProcessor adapter
        let micAdapter = MicProcessorAdapter(micProcessor: micProcessor) { [weak self] levelData in
            self?.onLevelData?(levelData)
        }
        
        // Create FFT processor adapter with the FFT engine
        let fftAdapter = FFTProcessorAdapter(fftEngine: fftEngine) { [weak self] fftData in
            self?.onFFTData?(fftData)
        }
        
        // Register processors with router
        processors = [micAdapter, fftAdapter]
    }
    
    // MARK: - Configuration Methods
    
    func setLevelDataCallback(_ callback: @escaping (LevelData) -> Void) {
        onLevelData = callback
    }
    
    func setFFTDataCallback(_ callback: @escaping (FFTData) -> Void) {
        onFFTData = callback
    }
    
    func configureMicProcessor(smoothingEnabled: Bool, smoothingFactor: Float) {
        micProcessor.configure(smoothingEnabled: smoothingEnabled, smoothingFactor: smoothingFactor)
    }
    
    func configureFFTEngine(fftSize: Int, downsampleBins: Int = -1) {
        fftEngine.configure(fftSize: fftSize, downsampleBins: downsampleBins)
    }
    
    func setFFTEnabled(_ enabled: Bool) {
        fftEngine.isEnabled = enabled
    }
    
    // MARK: - Audio Processing Integration
    
    /// This method would replace the existing processAudio method in RealtimeAudioAnalyzer
    /// It demonstrates how the router decouples audio distribution from processing
    func processAudioWithRouter(buffer: AVAudioPCMBuffer, time: AVAudioTime) {
        // REAL-TIME SAFE: No logging, no memory allocations, no I/O operations
        
        // The router handles distribution to all processors independently
        // Each processor receives the same audio data but processes it independently
        // This eliminates coupling between MicProcessor and FFT processing
        router.routeBuffer(buffer, to: processors)
        
        // Note: The actual data emission (React Native events, etc.) would be handled
        // by the individual processor callbacks, maintaining real-time safety
    }
    
    /// Alternative method for routing raw samples directly
    func processRawSamples(_ samples: UnsafePointer<Float>, count: Int, timestamp: TimeInterval) {
        // REAL-TIME SAFE: Direct routing without buffer conversion
        router.routeSamples(samples, count: count, timestamp: timestamp, to: processors)
    }
    
    // MARK: - Processor Management
    
    /// Add a new processor to the routing system
    /// This demonstrates the extensibility of the router approach
    func addProcessor(_ processor: AudioProcessor) {
        processors.append(processor)
    }
    
    /// Remove a processor from the routing system
    func removeProcessor(_ processor: AudioProcessor) {
        // Note: This would require AudioProcessor to conform to Equatable
        // For now, this is a conceptual demonstration
    }
    
    /// Enable/disable specific processors without affecting others
    /// This demonstrates the independence achieved by the router
    func setProcessorEnabled(_ processorType: ProcessorType, enabled: Bool) {
        switch processorType {
        case .microphone:
            if enabled {
                // Ensure mic processor is in the list
                if !processors.contains(where: { $0 is MicProcessorAdapter }) {
                    let micAdapter = MicProcessorAdapter(micProcessor: micProcessor) { [weak self] levelData in
                        self?.onLevelData?(levelData)
                    }
                    processors.append(micAdapter)
                }
            } else {
                // Remove mic processor from the list
                processors.removeAll { $0 is MicProcessorAdapter }
            }
        case .fft:
            if enabled {
                // Ensure FFT processor is in the list
                if !processors.contains(where: { $0 is FFTProcessorAdapter }) {
                    let fftAdapter = FFTProcessorAdapter(fftEngine: fftEngine) { [weak self] fftData in
                        self?.onFFTData?(fftData)
                    }
                    processors.append(fftAdapter)
                }
            } else {
                // Remove FFT processor from the list
                processors.removeAll { $0 is FFTProcessorAdapter }
            }
        }
    }
    
    enum ProcessorType {
        case microphone
        case fft
    }
}

// MARK: - Benefits Demonstration

/*
 Benefits of the AudioBufferRouter approach:
 
 1. DECOUPLING: MicProcessor and FFT engine are completely independent
    - MicProcessor can work without FFT dependencies
    - FFT can be disabled without affecting microphone processing
    - Each processor can be tested in isolation
 
 2. REAL-TIME SAFETY: Router maintains real-time safety
    - No memory allocations in routing methods
    - No logging or I/O operations
    - Minimal overhead for audio distribution
 
 3. EXTENSIBILITY: Easy to add new processors
    - New processors just implement AudioProcessor protocol
    - No changes needed to existing processors
    - Router handles distribution automatically
 
 4. TESTABILITY: Each component can be tested independently
    - Mock processors can be injected for testing
    - Router behavior can be verified in isolation
    - Individual processors can be unit tested
 
 5. CONFIGURATION FLEXIBILITY: Processors can be enabled/disabled dynamically
    - FFT can be completely disabled without affecting levels
    - Different processor combinations can be used
    - Runtime configuration changes are safe
 
 This satisfies Requirement 3.3: "THE Audio_Callback SHALL route audio data to both 
 Mic_Processor and FFT_Engine independently"
 */