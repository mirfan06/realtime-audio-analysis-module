/**
 * Lock-free ring buffer implementation for real-time audio communication.
 * 
 * This implementation provides thread-safe, lock-free communication between
 * the real-time audio thread and other threads. It uses atomic operations
 * and memory barriers to ensure consistency without blocking.
 * 
 * Requirements: 9.3 - Implement lock-free communication patterns
 */

/**
 * Lock-free ring buffer for single-producer, single-consumer scenarios.
 * 
 * This implementation is optimized for real-time audio where:
 * - One thread (audio thread) writes data
 * - One thread (processing thread) reads data
 * - No blocking operations are allowed in the audio thread
 * - Memory allocations should be avoided in the audio thread
 * 
 * The buffer uses atomic operations for thread-safe access without locks.
 */
export class LockFreeRingBuffer<T> {
  private buffer: T[];
  private capacity: number;
  
  // Use Atomics for thread-safe index updates
  private indexBuffer: SharedArrayBuffer;
  private atomicIndices: Int32Array;
  private static readonly WRITE_INDEX_OFFSET = 0;
  private static readonly READ_INDEX_OFFSET = 1;

  /**
   * Create a lock-free ring buffer with the specified capacity.
   * 
   * @param capacity - Maximum number of items the buffer can hold
   */
  constructor(capacity: number) {
    if (capacity <= 0 || !Number.isInteger(capacity)) {
      throw new Error('LockFreeRingBuffer: capacity must be a positive integer');
    }
    
    // Ensure capacity is power of 2 for efficient modulo operations
    this.capacity = this.nextPowerOfTwo(capacity);
    this.buffer = new Array(this.capacity);
    
    // Initialize atomic indices using SharedArrayBuffer
    this.indexBuffer = new SharedArrayBuffer(2 * Int32Array.BYTES_PER_ELEMENT);
    this.atomicIndices = new Int32Array(this.indexBuffer);
    
    // Initialize indices
    Atomics.store(this.atomicIndices, LockFreeRingBuffer.WRITE_INDEX_OFFSET, 0);
    Atomics.store(this.atomicIndices, LockFreeRingBuffer.READ_INDEX_OFFSET, 0);
  }

  /**
   * Write an item to the buffer (producer operation).
   * 
   * This method is designed to be called from the real-time audio thread.
   * It will not block and returns false if the buffer is full.
   * 
   * @param item - Item to write to the buffer
   * @returns true if the item was written, false if buffer is full
   */
  write(item: T): boolean {
    const currentWriteIndex = Atomics.load(this.atomicIndices, LockFreeRingBuffer.WRITE_INDEX_OFFSET);
    const currentReadIndex = Atomics.load(this.atomicIndices, LockFreeRingBuffer.READ_INDEX_OFFSET);
    
    // Calculate next write position
    const nextWriteIndex = (currentWriteIndex + 1) & (this.capacity - 1);
    
    // Check if buffer is full (next write position would equal read position)
    if (nextWriteIndex === currentReadIndex) {
      return false; // Buffer is full
    }
    
    // Write the item
    this.buffer[currentWriteIndex] = item;
    
    // Memory barrier to ensure write completes before index update
    // Update write index atomically
    Atomics.store(this.atomicIndices, LockFreeRingBuffer.WRITE_INDEX_OFFSET, nextWriteIndex);
    
    return true;
  }

  /**
   * Read an item from the buffer (consumer operation).
   * 
   * This method is designed to be called from non-real-time threads.
   * It will not block and returns null if the buffer is empty.
   * 
   * @returns The next item in the buffer, or null if buffer is empty
   */
  read(): T | null {
    const currentReadIndex = Atomics.load(this.atomicIndices, LockFreeRingBuffer.READ_INDEX_OFFSET);
    const currentWriteIndex = Atomics.load(this.atomicIndices, LockFreeRingBuffer.WRITE_INDEX_OFFSET);
    
    // Check if buffer is empty
    if (currentReadIndex === currentWriteIndex) {
      return null; // Buffer is empty
    }
    
    // Read the item
    const item = this.buffer[currentReadIndex];
    
    // Calculate next read position
    const nextReadIndex = (currentReadIndex + 1) & (this.capacity - 1);
    
    // Memory barrier to ensure read completes before index update
    // Update read index atomically
    Atomics.store(this.atomicIndices, LockFreeRingBuffer.READ_INDEX_OFFSET, nextReadIndex);
    
    return item;
  }

  /**
   * Get the current number of items in the buffer.
   * 
   * Note: This is an approximation and may not be exact due to concurrent access.
   * 
   * @returns Approximate number of items in the buffer
   */
  size(): number {
    const writeIndex = Atomics.load(this.atomicIndices, LockFreeRingBuffer.WRITE_INDEX_OFFSET);
    const readIndex = Atomics.load(this.atomicIndices, LockFreeRingBuffer.READ_INDEX_OFFSET);
    
    return (writeIndex - readIndex + this.capacity) & (this.capacity - 1);
  }

  /**
   * Check if the buffer is empty.
   * 
   * @returns true if the buffer is empty, false otherwise
   */
  isEmpty(): boolean {
    const writeIndex = Atomics.load(this.atomicIndices, LockFreeRingBuffer.WRITE_INDEX_OFFSET);
    const readIndex = Atomics.load(this.atomicIndices, LockFreeRingBuffer.READ_INDEX_OFFSET);
    
    return writeIndex === readIndex;
  }

  /**
   * Check if the buffer is full.
   * 
   * @returns true if the buffer is full, false otherwise
   */
  isFull(): boolean {
    const writeIndex = Atomics.load(this.atomicIndices, LockFreeRingBuffer.WRITE_INDEX_OFFSET);
    const readIndex = Atomics.load(this.atomicIndices, LockFreeRingBuffer.READ_INDEX_OFFSET);
    
    const nextWriteIndex = (writeIndex + 1) & (this.capacity - 1);
    return nextWriteIndex === readIndex;
  }

  /**
   * Get the buffer capacity.
   * 
   * @returns Maximum number of items the buffer can hold
   */
  getCapacity(): number {
    return this.capacity;
  }

  /**
   * Clear all items from the buffer.
   * 
   * Note: This operation is not atomic and should only be called when
   * no other threads are accessing the buffer.
   */
  clear(): void {
    Atomics.store(this.atomicIndices, LockFreeRingBuffer.WRITE_INDEX_OFFSET, 0);
    Atomics.store(this.atomicIndices, LockFreeRingBuffer.READ_INDEX_OFFSET, 0);
    
    // Clear buffer contents (optional, for garbage collection)
    this.buffer.fill(undefined as any);
  }

  /**
   * Calculate the next power of 2 greater than or equal to the given number.
   * 
   * @param n - Input number
   * @returns Next power of 2
   */
  private nextPowerOfTwo(n: number): number {
    if (n <= 1) return 1;
    
    let power = 1;
    while (power < n) {
      power *= 2;
    }
    
    return power;
  }

  /**
   * Get buffer statistics for debugging and monitoring.
   * 
   * @returns Object containing buffer state information
   */
  getStats(): {
    capacity: number;
    size: number;
    isEmpty: boolean;
    isFull: boolean;
    writeIndex: number;
    readIndex: number;
  } {
    const writeIndex = Atomics.load(this.atomicIndices, LockFreeRingBuffer.WRITE_INDEX_OFFSET);
    const readIndex = Atomics.load(this.atomicIndices, LockFreeRingBuffer.READ_INDEX_OFFSET);
    
    return {
      capacity: this.capacity,
      size: this.size(),
      isEmpty: this.isEmpty(),
      isFull: this.isFull(),
      writeIndex,
      readIndex
    };
  }
}

/**
 * Lock-free ring buffer specialized for audio samples.
 * 
 * This is a convenience wrapper around LockFreeRingBuffer that's optimized
 * for passing audio data between threads.
 */
export interface AudioFrame {
  samples: Float32Array;
  frameCount: number;
  timestamp: number;
}

export class AudioRingBuffer extends LockFreeRingBuffer<AudioFrame> {
  /**
   * Create an audio ring buffer with the specified capacity.
   * 
   * @param capacity - Maximum number of audio frames the buffer can hold
   */
  constructor(capacity: number) {
    super(capacity);
  }

  /**
   * Write audio samples to the buffer.
   * 
   * @param samples - Audio samples to write
   * @param frameCount - Number of frames in the samples
   * @param timestamp - Optional timestamp for the audio frame
   * @returns true if the frame was written, false if buffer is full
   */
  writeAudio(samples: Float32Array, frameCount: number, timestamp?: number): boolean {
    const frame: AudioFrame = {
      samples: new Float32Array(samples), // Create a copy to avoid shared references
      frameCount,
      timestamp: timestamp ?? performance.now()
    };
    
    return this.write(frame);
  }

  /**
   * Read audio samples from the buffer.
   * 
   * @returns The next audio frame, or null if buffer is empty
   */
  readAudio(): AudioFrame | null {
    return this.read();
  }
}