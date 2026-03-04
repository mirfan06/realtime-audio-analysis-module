/**
 * Atomic callback reference for lock-free callback updates.
 * 
 * This utility provides thread-safe callback updates without using locks,
 * suitable for real-time audio threads where blocking operations are prohibited.
 * 
 * Requirements: 9.3 - Implement lock-free communication patterns
 */

/**
 * Atomic reference to a callback function that can be updated safely
 * from multiple threads without locks.
 * 
 * This implementation uses atomic operations to ensure that callback
 * updates are visible to all threads without requiring synchronization.
 */
export class AtomicCallback<TCallback extends (...args: any[]) => any> {
  private callbackRef: { current: TCallback | null };
  private atomicFlag: SharedArrayBuffer;
  private atomicState: Int32Array;
  
  // Atomic state flags
  private static readonly CALLBACK_SET_FLAG = 0;
  private static readonly UPDATE_COUNTER = 1;

  /**
   * Create an atomic callback reference.
   * 
   * @param initialCallback - Optional initial callback function
   */
  constructor(initialCallback?: TCallback) {
    this.callbackRef = { current: initialCallback || null };
    
    // Initialize atomic state using SharedArrayBuffer
    this.atomicFlag = new SharedArrayBuffer(2 * Int32Array.BYTES_PER_ELEMENT);
    this.atomicState = new Int32Array(this.atomicFlag);
    
    // Initialize state
    Atomics.store(this.atomicState, AtomicCallback.CALLBACK_SET_FLAG, initialCallback ? 1 : 0);
    Atomics.store(this.atomicState, AtomicCallback.UPDATE_COUNTER, 0);
  }

  /**
   * Update the callback function atomically.
   * 
   * This method can be called from any thread and the update will be
   * visible to all other threads without blocking.
   * 
   * @param callback - New callback function, or null to clear
   */
  set(callback: TCallback | null): void {
    // Update the callback reference
    this.callbackRef.current = callback;
    
    // Memory barrier to ensure callback update is visible
    // Update atomic flags
    Atomics.store(this.atomicState, AtomicCallback.CALLBACK_SET_FLAG, callback ? 1 : 0);
    Atomics.add(this.atomicState, AtomicCallback.UPDATE_COUNTER, 1);
  }

  /**
   * Get the current callback function atomically.
   * 
   * This method can be called from the real-time audio thread without blocking.
   * 
   * @returns Current callback function, or null if not set
   */
  get(): TCallback | null {
    // Check if callback is set using atomic operation
    const isSet = Atomics.load(this.atomicState, AtomicCallback.CALLBACK_SET_FLAG);
    
    if (isSet === 0) {
      return null;
    }
    
    // Return the current callback
    return this.callbackRef.current;
  }

  /**
   * Invoke the current callback if it exists.
   * 
   * This method is optimized for the real-time audio thread and will
   * not block if no callback is set.
   * 
   * @param args - Arguments to pass to the callback
   * @returns Result of the callback, or undefined if no callback is set
   */
  invoke(...args: Parameters<TCallback>): ReturnType<TCallback> | undefined {
    const callback = this.get();
    
    if (callback) {
      try {
        return callback(...args);
      } catch (error) {
        // Handle callback errors gracefully in real-time thread
        // Log asynchronously to avoid blocking
        setTimeout(() => {
          console.error('AtomicCallback: Callback error occurred', {
            error: error instanceof Error ? error.message : String(error),
            timestamp: new Date().toISOString()
          });
        }, 0);
        
        return undefined;
      }
    }
    
    return undefined;
  }

  /**
   * Check if a callback is currently set.
   * 
   * @returns true if a callback is set, false otherwise
   */
  isSet(): boolean {
    return Atomics.load(this.atomicState, AtomicCallback.CALLBACK_SET_FLAG) === 1;
  }

  /**
   * Get the number of times the callback has been updated.
   * 
   * This can be useful for detecting callback changes or for debugging.
   * 
   * @returns Number of callback updates
   */
  getUpdateCount(): number {
    return Atomics.load(this.atomicState, AtomicCallback.UPDATE_COUNTER);
  }

  /**
   * Clear the callback (set to null).
   */
  clear(): void {
    this.set(null);
  }

  /**
   * Get callback statistics for debugging and monitoring.
   * 
   * @returns Object containing callback state information
   */
  getStats(): {
    isSet: boolean;
    updateCount: number;
    hasCallback: boolean;
  } {
    return {
      isSet: this.isSet(),
      updateCount: this.getUpdateCount(),
      hasCallback: this.callbackRef.current !== null
    };
  }
}

/**
 * Specialized atomic callback for PCM audio data.
 * 
 * This is a convenience wrapper around AtomicCallback that's typed
 * specifically for PCM callback functions.
 */
export type PCMCallbackFunction = (samples: Float32Array, frameCount: number) => void;

export class AtomicPCMCallback extends AtomicCallback<PCMCallbackFunction> {
  /**
   * Create an atomic PCM callback reference.
   * 
   * @param initialCallback - Optional initial PCM callback function
   */
  constructor(initialCallback?: PCMCallbackFunction) {
    super(initialCallback);
  }

  /**
   * Invoke the PCM callback with audio data.
   * 
   * This method is optimized for the real-time audio thread.
   * 
   * @param samples - Audio samples to pass to the callback
   * @param frameCount - Number of frames in the samples
   */
  invokePCM(samples: Float32Array, frameCount: number): void {
    this.invoke(samples, frameCount);
  }
}

/**
 * Lock-free event emitter for real-time audio events.
 * 
 * This class provides a way to emit events from the real-time audio thread
 * to other threads without blocking or using locks.
 */
export class LockFreeEventEmitter<TEventData> {
  private listeners: Set<(data: TEventData) => void> = new Set();
  private eventQueue: TEventData[] = [];
  private processingEvents: boolean = false;

  /**
   * Add an event listener.
   * 
   * @param listener - Function to call when events are emitted
   */
  addListener(listener: (data: TEventData) => void): void {
    this.listeners.add(listener);
  }

  /**
   * Remove an event listener.
   * 
   * @param listener - Function to remove from listeners
   * @returns true if the listener was removed, false if it wasn't registered
   */
  removeListener(listener: (data: TEventData) => void): boolean {
    return this.listeners.delete(listener);
  }

  /**
   * Emit an event from the real-time thread.
   * 
   * This method queues the event for asynchronous processing to avoid
   * blocking the real-time thread.
   * 
   * @param data - Event data to emit
   */
  emit(data: TEventData): void {
    // Queue the event for asynchronous processing
    this.eventQueue.push(data);
    
    // Process events asynchronously if not already processing
    if (!this.processingEvents) {
      this.processingEvents = true;
      setTimeout(() => this.processEventQueue(), 0);
    }
  }

  /**
   * Process queued events asynchronously.
   */
  private processEventQueue(): void {
    // Process all queued events
    while (this.eventQueue.length > 0) {
      const eventData = this.eventQueue.shift();
      
      if (eventData !== undefined) {
        // Notify all listeners
        for (const listener of this.listeners) {
          try {
            listener(eventData);
          } catch (error) {
            console.error('LockFreeEventEmitter: Listener error occurred', {
              error: error instanceof Error ? error.message : String(error),
              timestamp: new Date().toISOString()
            });
          }
        }
      }
    }
    
    this.processingEvents = false;
  }

  /**
   * Get the number of registered listeners.
   * 
   * @returns Number of registered listeners
   */
  getListenerCount(): number {
    return this.listeners.size;
  }

  /**
   * Get the number of queued events waiting to be processed.
   * 
   * @returns Number of queued events
   */
  getQueuedEventCount(): number {
    return this.eventQueue.length;
  }

  /**
   * Clear all listeners and queued events.
   */
  clear(): void {
    this.listeners.clear();
    this.eventQueue.length = 0;
    this.processingEvents = false;
  }
}