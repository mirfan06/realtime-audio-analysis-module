/**
 * Tests for AtomicCallback implementation.
 * 
 * These tests verify the atomic callback functionality including
 * thread-safe updates and invocation patterns.
 */

import { AtomicCallback, AtomicPCMCallback, LockFreeEventEmitter } from '../AtomicCallback';

describe('AtomicCallback', () => {
  describe('Basic Operations', () => {
    it('should create callback with initial value', () => {
      const initialCallback = (x: number) => x * 2;
      const atomicCallback = new AtomicCallback(initialCallback);
      
      expect(atomicCallback.isSet()).toBe(true);
      expect(atomicCallback.get()).toBe(initialCallback);
      expect(atomicCallback.getUpdateCount()).toBe(0);
    });

    it('should create callback without initial value', () => {
      const atomicCallback = new AtomicCallback<(x: number) => number>();
      
      expect(atomicCallback.isSet()).toBe(false);
      expect(atomicCallback.get()).toBe(null);
      expect(atomicCallback.getUpdateCount()).toBe(0);
    });

    it('should update callback atomically', () => {
      const atomicCallback = new AtomicCallback<(x: number) => number>();
      const callback = (x: number) => x * 3;
      
      atomicCallback.set(callback);
      
      expect(atomicCallback.isSet()).toBe(true);
      expect(atomicCallback.get()).toBe(callback);
      expect(atomicCallback.getUpdateCount()).toBe(1);
    });

    it('should clear callback', () => {
      const callback = (x: number) => x * 2;
      const atomicCallback = new AtomicCallback(callback);
      
      atomicCallback.clear();
      
      expect(atomicCallback.isSet()).toBe(false);
      expect(atomicCallback.get()).toBe(null);
      expect(atomicCallback.getUpdateCount()).toBe(1);
    });

    it('should invoke callback with correct arguments', () => {
      const mockCallback = jest.fn((x: number, y: string) => `${x}-${y}`);
      const atomicCallback = new AtomicCallback(mockCallback);
      
      const result = atomicCallback.invoke(42, 'test');
      
      expect(mockCallback).toHaveBeenCalledWith(42, 'test');
      expect(result).toBe('42-test');
    });

    it('should return undefined when invoking null callback', () => {
      const atomicCallback = new AtomicCallback<(x: number) => number>();
      
      const result = atomicCallback.invoke(42);
      
      expect(result).toBe(undefined);
    });

    it('should handle callback errors gracefully', () => {
      const errorCallback = () => {
        throw new Error('Test error');
      };
      const atomicCallback = new AtomicCallback(errorCallback);
      
      // Should not throw, should return undefined
      const result = atomicCallback.invoke();
      expect(result).toBe(undefined);
    });

    it('should track update count correctly', () => {
      const atomicCallback = new AtomicCallback<() => void>();
      
      expect(atomicCallback.getUpdateCount()).toBe(0);
      
      atomicCallback.set(() => {});
      expect(atomicCallback.getUpdateCount()).toBe(1);
      
      atomicCallback.set(() => {});
      expect(atomicCallback.getUpdateCount()).toBe(2);
      
      atomicCallback.clear();
      expect(atomicCallback.getUpdateCount()).toBe(3);
    });
  });

  describe('Statistics', () => {
    it('should provide accurate statistics', () => {
      const atomicCallback = new AtomicCallback<() => void>();
      
      let stats = atomicCallback.getStats();
      expect(stats.isSet).toBe(false);
      expect(stats.hasCallback).toBe(false);
      expect(stats.updateCount).toBe(0);
      
      atomicCallback.set(() => {});
      
      stats = atomicCallback.getStats();
      expect(stats.isSet).toBe(true);
      expect(stats.hasCallback).toBe(true);
      expect(stats.updateCount).toBe(1);
    });
  });
});

describe('AtomicPCMCallback', () => {
  it('should handle PCM callback correctly', () => {
    const mockCallback = jest.fn();
    const atomicPCMCallback = new AtomicPCMCallback(mockCallback);
    const samples = new Float32Array([0.1, 0.2, 0.3]);
    
    atomicPCMCallback.invokePCM(samples, 3);
    
    expect(mockCallback).toHaveBeenCalledWith(samples, 3);
  });

  it('should handle null PCM callback gracefully', () => {
    const atomicPCMCallback = new AtomicPCMCallback();
    const samples = new Float32Array([0.1, 0.2, 0.3]);
    
    // Should not throw
    atomicPCMCallback.invokePCM(samples, 3);
  });
});

describe('LockFreeEventEmitter', () => {
  it('should add and remove listeners', () => {
    const emitter = new LockFreeEventEmitter<string>();
    const listener = jest.fn();
    
    emitter.addListener(listener);
    expect(emitter.getListenerCount()).toBe(1);
    
    const removed = emitter.removeListener(listener);
    expect(removed).toBe(true);
    expect(emitter.getListenerCount()).toBe(0);
  });

  it('should emit events to all listeners', (done) => {
    const emitter = new LockFreeEventEmitter<string>();
    const listener1 = jest.fn();
    const listener2 = jest.fn();
    
    emitter.addListener(listener1);
    emitter.addListener(listener2);
    
    emitter.emit('test-event');
    
    // Events are processed asynchronously
    setTimeout(() => {
      expect(listener1).toHaveBeenCalledWith('test-event');
      expect(listener2).toHaveBeenCalledWith('test-event');
      done();
    }, 10);
  });

  it('should handle listener errors gracefully', (done) => {
    const emitter = new LockFreeEventEmitter<string>();
    const errorListener = () => {
      throw new Error('Test error');
    };
    const goodListener = jest.fn();
    
    emitter.addListener(errorListener);
    emitter.addListener(goodListener);
    
    emitter.emit('test-event');
    
    // Events are processed asynchronously
    setTimeout(() => {
      expect(goodListener).toHaveBeenCalledWith('test-event');
      done();
    }, 10);
  });

  it('should clear all listeners and events', () => {
    const emitter = new LockFreeEventEmitter<string>();
    const listener = jest.fn();
    
    emitter.addListener(listener);
    emitter.emit('test-event');
    
    expect(emitter.getListenerCount()).toBe(1);
    expect(emitter.getQueuedEventCount()).toBe(1);
    
    emitter.clear();
    
    expect(emitter.getListenerCount()).toBe(0);
    expect(emitter.getQueuedEventCount()).toBe(0);
  });
});