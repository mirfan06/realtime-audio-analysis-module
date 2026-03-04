package com.realtimeaudio

import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference
import kotlin.concurrent.thread

/**
 * Lock-free atomic callback reference for thread-safe callback updates.
 * 
 * This class provides atomic callback updates without locks, suitable for
 * real-time audio threads where blocking operations are prohibited.
 */
class AtomicPCMCallback {
    private val callbackRef = AtomicReference<PCMCallback?>(null)
    
    /**
     * Update the callback atomically.
     */
    fun set(callback: PCMCallback?) {
        callbackRef.set(callback)
    }
    
    /**
     * Get the current callback atomically.
     */
    fun get(): PCMCallback? {
        return callbackRef.get()
    }
    
    /**
     * Invoke the callback if it exists.
     */
    fun invoke(samples: FloatArray, frameCount: Int) {
        val callback = get()
        callback?.invoke(samples, frameCount)
    }
}

/**
 * Android implementation of MicInput interface using AudioRecord.
 * 
 * This implementation provides clean microphone capture functionality that:
 * - Only handles raw PCM audio capture
 * - Does not contain any DSP processing logic
 * - Does not contain routing or orchestration logic
 * - Maintains real-time thread safety
 * 
 * Requirements: 2.1, 2.2, 5.1, 9.1
 */
class MicInputAndroid : MicInput {
    
    // Configuration and state
    private var audioRecord: AudioRecord? = null
    private var recordingThread: Thread? = null
    private val isRecording = AtomicBoolean(false)
    
    // Lock-free atomic callback reference
    private val atomicCallback = AtomicPCMCallback()
    
    // Audio configuration
    private var sampleRate: Int = 0
    private var channels: Int = 0
    private var bufferSize: Int = 0
    private var audioBuffer: ShortArray? = null
    private var floatBuffer: FloatArray? = null
    
    // Zero-copy optimization: Pre-allocated conversion buffer
    private var conversionBuffer: FloatArray? = null
    private val conversionScale = 1.0f / 32768.0f
    
    // Enhanced error handler
    private val errorHandler = MicInputErrorHandler()
    
    /**
     * Start microphone capture with the specified configuration and callback.
     * 
     * @param config Audio capture configuration
     * @param onPCM Callback to receive raw PCM audio data
     * @throws MicInputException if configuration is invalid or capture cannot be started
     */
    override suspend fun start(config: MicInputConfig, onPCM: PCMCallback) {
        if (isRecording.get()) {
            throw MicInputException(
                MicInputErrorType.ALREADY_RUNNING,
                "Microphone capture is already running"
            )
        }
        
        try {
            // Use enhanced error handler to create AudioRecord with fallback
            val result = errorHandler.createAudioRecordWithFallback(config)
            
            if (result.isFailure) {
                throw result.error ?: MicInputException(
                    MicInputErrorType.PLATFORM_ERROR,
                    "Unknown error during AudioRecord creation"
                )
            }
            
            // Store successful configuration and AudioRecord
            val actualConfig = result.actualConfig!!
            this.sampleRate = actualConfig.sampleRate
            this.channels = actualConfig.channels
            this.bufferSize = actualConfig.bufferSize
            this.audioRecord = result.audioRecord
            
            // Store callback using atomic reference
            atomicCallback.set(onPCM)
            
            // Allocate buffers (done once, not in real-time thread)
            audioBuffer = ShortArray(bufferSize * channels)
            floatBuffer = FloatArray(bufferSize * channels)
            
            // Zero-copy optimization: Pre-allocate conversion buffer to avoid repeated allocations
            conversionBuffer = FloatArray(bufferSize * channels)
            
            // Start recording
            audioRecord?.startRecording()
            isRecording.set(true)
            
            // Start recording thread
            recordingThread = thread(name = "MicInputAndroid-Recording") {
                recordingLoop()
            }
            
        } catch (e: MicInputException) {
            cleanup()
            throw e
        } catch (e: Exception) {
            cleanup()
            throw MicInputException(
                MicInputErrorType.PLATFORM_ERROR,
                "Unexpected error during microphone start: ${e.message}",
                e
            )
        }
    }
    
    /**
     * Stop microphone capture.
     */
    override suspend fun stop() {
        if (!isRecording.get()) {
            return // Already stopped
        }
        
        isRecording.set(false)
        
        // Wait for recording thread to finish
        recordingThread?.join(1000) // Wait up to 1 second
        
        cleanup()
    }
    
    /**
     * Query the current capture state.
     * 
     * @return true if microphone capture is currently active, false otherwise
     */
    override fun isRunning(): Boolean {
        return isRecording.get()
    }
    
    /**
     * Update the PCM callback while capture is running.
     * 
     * This method allows changing the callback function without stopping and
     * restarting the capture. The update is performed using atomic operations
     * for lock-free thread safety.
     * 
     * @param onPCM New callback to receive raw PCM audio data
     */
    override fun updateCallback(onPCM: PCMCallback) {
        atomicCallback.set(onPCM)
    }
    
    /**
     * Main recording loop that runs in a separate thread.
     * 
     * This method contains the real-time audio processing logic and must:
     * - Not perform dynamic memory allocations
     * - Not use logging operations
     * - Not acquire locks that could block
     * - Not throw exceptions
     * 
     * Zero-copy optimizations:
     * - Uses pre-allocated buffers to avoid allocations in real-time thread
     * - Minimizes data transformations and copying
     * - Reuses the same buffer instances across callback invocations
     */
    private fun recordingLoop() {
        val audioBuffer = this.audioBuffer ?: return
        val floatBuffer = this.floatBuffer ?: return
        val conversionBuffer = this.conversionBuffer ?: return
        val audioRecord = this.audioRecord ?: return
        
        while (isRecording.get()) {
            try {
                // Read audio data (blocking call, but that's expected)
                val readCount = audioRecord.read(audioBuffer, 0, audioBuffer.size)
                
                if (readCount > 0) {
                    // Zero-copy optimization: Convert 16-bit samples to float samples in-place
                    // Use pre-calculated scale factor to avoid division in loop
                    for (i in 0 until readCount) {
                        conversionBuffer[i] = audioBuffer[i] * conversionScale
                    }
                    
                    // Invoke callback using atomic reference (lock-free)
                    // Pass the pre-allocated buffer directly to avoid copying
                    // No timestamp generation, no logging, no allocations
                    atomicCallback.invoke(conversionBuffer, readCount / channels)
                    
                } else if (readCount < 0) {
                    // Handle recording errors using error handler
                    val error = errorHandler.handleRecordingError(readCount)
                    if (error != null) {
                        // Error occurred - break silently to avoid blocking
                        // No logging in real-time thread
                        break
                    }
                }
                
            } catch (e: Exception) {
                // Handle exceptions gracefully without logging
                // Real-time thread must not throw exceptions
                break
            }
        }
    }
    
    /**
     * Clean up resources.
     */
    private fun cleanup() {
        try {
            audioRecord?.stop()
        } catch (e: Exception) {
            // Ignore cleanup errors
        }
        
        try {
            audioRecord?.release()
        } catch (e: Exception) {
            // Ignore cleanup errors
        }
        
        audioRecord = null
        recordingThread = null
        audioBuffer = null
        floatBuffer = null
        conversionBuffer = null
        atomicCallback.set(null)
    }
}

/**
 * Type aliases for Kotlin compatibility with TypeScript interfaces
 */
typealias PCMCallback = (samples: FloatArray, frameCount: Int) -> Unit

/**
 * Data class representing microphone input configuration
 */
data class MicInputConfig(
    val sampleRate: Int,
    val channels: Int,
    val bufferSize: Int
)

/**
 * Interface for microphone input implementations
 */
interface MicInput {
    suspend fun start(config: MicInputConfig, onPCM: PCMCallback)
    suspend fun stop()
    fun isRunning(): Boolean
    fun updateCallback(onPCM: PCMCallback)
}