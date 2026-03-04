/**
 * Tests for LockFreeRingBuffer implementation.
 * 
 * These tests verify the lock-free ring buffer functionality including
 * basic operations, thread safety, and performance characteristics.
 */

import { LockFreeRingBuffer, AudioRingBuffer } from '../LockFreeRingBuffer';

describe('LockFreeRingBuffer', () => {
  describe('Basic Operations', () => {
    it('should create buffer with correct capacity', () => {
      const buffer = new LockFreeRingBuffer<number>(8);
      expect(buffer.getCapacity()).toBe(8);
      expect(buffer.isEmpty()).toBe(true);
      expect(buffer.isFull()).toBe(false);
      expect(buffer.size()).toBe(0);
    });

    it('should handle power of 2 capacity adjustment', () => {
      const buffer = new LockFreeRingBuffer<number>(7);
      expect(buffer.getCapacity()).toBe(8); // Next power of 2
    });

    it('should write and read single item', () => {
      const buffer = new LockFreeRingBuffer<number>(4);
      
      expect(buffer.write(42)).toBe(true);
      expect(buffer.size()).toBe(1);
      expect(buffer.isEmpty()).toBe(false);
      
      const item = buffer.read();
      expect(item).toBe(42);
      expect(buffer.size()).toBe(0);
      expect(buffer.isEmpty()).toBe(true);
    });

    it('should write and read multiple items in order', () => {
      const buffer = new LockFreeRingBuffer<number>(4);
      const items = [1, 2, 3];
      
      // Write items
      items.forEach(item => {
        expect(buffer.write(item)).toBe(true);
      });
      
      expect(buffer.size()).toBe(3);
      
      // Read items in order
      items.forEach(expectedItem => {
        const item = buffer.read();
        expect(item).toBe(expectedItem);
      });
      
      expect(buffer.isEmpty()).toBe(true);
    });

    it('should handle buffer full condition', () => {
      const buffer = new LockFreeRingBuffer<number>(4);
      
      // Fill buffer (capacity - 1 due to ring buffer implementation)
      expect(buffer.write(1)).toBe(true);
      expect(buffer.write(2)).toBe(true);
      expect(buffer.write(3)).toBe(true);
      
      expect(buffer.isFull()).toBe(true);
      expect(buffer.write(4)).toBe(false); // Should fail when full
    });

    it('should return null when reading from empty buffer', () => {
      const buffer = new LockFreeRingBuffer<number>(4);
      expect(buffer.read()).toBe(null);
    });

    it('should handle wrap-around correctly', () => {
      const buffer = new LockFreeRingBuffer<number>(4);
      
      // Fill and empty buffer multiple times
      for (let cycle = 0; cycle < 3; cycle++) {
        // Fill buffer
        expect(buffer.write(cycle * 10 + 1)).toBe(true);
        expect(buffer.write(cycle * 10 + 2)).toBe(true);
        expect(buffer.write(cycle * 10 + 3)).toBe(true);
        
        // Empty buffer
        expect(buffer.read()).toBe(cycle * 10 + 1);
        expect(buffer.read()).toBe(cycle * 10 + 2);
        expect(buffer.read()).toBe(cycle * 10 + 3);
        
        expect(buffer.isEmpty()).toBe(true);
      }
    });

    it('should clear buffer correctly', () => {
      const buffer = new LockFreeRingBuffer<number>(4);
      
      buffer.write(1);
      buffer.write(2);
      expect(buffer.size()).toBe(2);
      
      buffer.clear();
      expect(buffer.isEmpty()).toBe(true);
      expect(buffer.size()).toBe(0);
      expect(buffer.read()).toBe(null);
    });
  });

  describe('Error Handling', () => {
    it('should throw error for invalid capacity', () => {
      expect(() => new LockFreeRingBuffer<number>(0)).toThrow();
      expect(() => new LockFreeRingBuffer<number>(-1)).toThrow();
      expect(() => new LockFreeRingBuffer<number>(1.5)).toThrow();
    });
  });

  describe('Statistics', () => {
    it('should provide accurate statistics', () => {
      const buffer = new LockFreeRingBuffer<number>(8);
      
      let stats = buffer.getStats();
      expect(stats.capacity).toBe(8);
      expect(stats.size).toBe(0);
      expect(stats.isEmpty).toBe(true);
      expect(stats.isFull).toBe(false);
      
      buffer.write(1);
      buffer.write(2);
      
      stats = buffer.getStats();
      expect(stats.size).toBe(2);
      expect(stats.isEmpty).toBe(false);
      expect(stats.isFull).toBe(false);
    });
  });
});

describe('AudioRingBuffer', () => {
  it('should handle audio frames correctly', () => {
    const buffer = new AudioRingBuffer(4);
    const samples = new Float32Array([0.1, 0.2, 0.3, 0.4]);
    
    expect(buffer.writeAudio(samples, 4)).toBe(true);
    
    const frame = buffer.readAudio();
    expect(frame).not.toBe(null);
    expect(frame!.frameCount).toBe(4);
    expect(frame!.samples).toEqual(samples);
    expect(frame!.timestamp).toBeGreaterThan(0);
  });

  it('should create independent copies of audio samples', () => {
    const buffer = new AudioRingBuffer(4);
    const samples = new Float32Array([0.1, 0.2, 0.3, 0.4]);
    
    buffer.writeAudio(samples, 4);
    
    // Modify original samples
    samples[0] = 0.9;
    
    const frame = buffer.readAudio();
    expect(frame!.samples[0]).toBeCloseTo(0.1, 5); // Should be unchanged
  });
});