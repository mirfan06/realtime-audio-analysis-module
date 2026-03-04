import Foundation

/// Isolated smoothing engine for audio level data
/// Applies temporal filtering to RMS and peak values independently
/// Real-time safe with no memory allocations or logging
class LevelSmoother {
    
    // MARK: - Private Properties
    
    private var smoothRms: Float = 0.0
    private var smoothPeak: Float = 0.0
    private var smoothingFactor: Float = 0.1
    private var enabled: Bool = false
    
    // MARK: - Public Interface
    
    /// Apply smoothing to RMS and peak values
    /// - Parameters:
    ///   - rms: Current RMS value
    ///   - peak: Current peak value
    /// - Returns: Tuple containing smoothed RMS and peak values
    /// PERFORMANCE OPTIMIZATION: Minimal branching and fused multiply-add operations
    func smooth(rms: Float, peak: Float) -> (rms: Float, peak: Float) {
        if enabled {
            // Exponential smoothing with fused multiply-add for better performance
            // new_value = old_value + (current - old_value) * factor
            let rmsResult = smoothRms + (rms - smoothRms) * smoothingFactor
            let peakResult = smoothPeak + (peak - smoothPeak) * smoothingFactor
            
            // Update state
            smoothRms = rmsResult
            smoothPeak = peakResult
            
            return (rms: rmsResult, peak: peakResult)
        } else {
            // No smoothing - update internal state for consistency
            smoothRms = rms
            smoothPeak = peak
            return (rms: rms, peak: peak)
        }
    }
    
    /// Configure smoothing parameters
    /// - Parameters:
    ///   - enabled: Whether smoothing is enabled
    ///   - factor: Smoothing factor (0.0 to 1.0)
    func configure(enabled: Bool, factor: Float) {
        self.enabled = enabled
        // Clamp factor to valid range without logging
        self.smoothingFactor = max(0.0, min(1.0, factor))
    }
    
    /// Reset smoothing state
    func reset() {
        smoothRms = 0.0
        smoothPeak = 0.0
    }
}