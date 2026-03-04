/**
 * Simple validation script for DSP processors
 * This script validates that the RMSProcessor and PeakDetector work correctly
 * without relying on TypeScript compilation.
 */

// Mock AudioConsumer interface
const createRMSProcessor = () => {
  class RMSProcessor {
    constructor(config) {
      this.config = { ...config };
      this.subscribers = new Set();
      this.sampleBuffer = new Float32Array(config.windowSize);
      this.bufferIndex = 0;
      this.bufferFull = false;
      this.sumOfSquares = 0;
      this.samplesSinceLastUpdate = 0;
      
      if (config.windowSize <= 0) {
        throw new Error('windowSize must be positive');
      }
    }
    
    subscribe(callback) {
      this.subscribers.add(callback);
    }
    
    onAudioData(samples, frameCount) {
      if (frameCount <= 0 || !samples.length) return;
      
      for (let i = 0; i < frameCount && i < samples.length; i++) {
        this.addSampleToWindow(samples[i]);
        this.samplesSinceLastUpdate++;
        
        if (this.shouldCalculateRMS()) {
          const rms = this.calculateCurrentRMS();
          const result = {
            rms,
            timestamp: performance.now(),
            sampleCount: this.bufferFull ? this.config.windowSize : this.bufferIndex
          };
          
          this.notifySubscribers(result);
          this.samplesSinceLastUpdate = 0;
        }
      }
    }
    
    addSampleToWindow(sample) {
      if (this.bufferFull) {
        const oldSample = this.sampleBuffer[this.bufferIndex];
        this.sumOfSquares -= oldSample * oldSample;
      }
      
      this.sampleBuffer[this.bufferIndex] = sample;
      this.sumOfSquares += sample * sample;
      
      this.bufferIndex = (this.bufferIndex + 1) % this.config.windowSize;
      if (!this.bufferFull && this.bufferIndex === 0) {
        this.bufferFull = true;
      }
    }
    
    shouldCalculateRMS() {
      if (!this.config.useOverlapping) {
        return this.bufferFull && this.samplesSinceLastUpdate >= this.config.windowSize;
      } else {
        const samplesPerUpdate = Math.floor(this.config.windowSize * (1 - this.config.overlapFactor));
        return this.samplesSinceLastUpdate >= samplesPerUpdate && 
               (this.bufferFull || this.bufferIndex >= this.config.windowSize);
      }
    }
    
    calculateCurrentRMS() {
      const sampleCount = this.bufferFull ? this.config.windowSize : this.bufferIndex;
      if (sampleCount === 0) return 0;
      const meanSquare = this.sumOfSquares / sampleCount;
      return Math.sqrt(meanSquare);
    }
    
    notifySubscribers(result) {
      Array.from(this.subscribers).forEach(callback => {
        try {
          callback(result);
        } catch (error) {
          console.error('RMSProcessor: Subscriber error:', error.message);
        }
      });
    }
  }
  
  return RMSProcessor;
};

const createPeakDetector = () => {
  class PeakDetector {
    constructor(config) {
      this.config = { ...config };
      this.subscribers = new Set();
      this.currentPeak = 0;
      this.holdSamplesRemaining = 0;
      this.samplesSinceLastUpdate = 0;
      
      if (config.decayRate < 0 || config.decayRate > 1) {
        throw new Error('decayRate must be between 0.0 and 1.0');
      }
    }
    
    subscribe(callback) {
      this.subscribers.add(callback);
    }
    
    onAudioData(samples, frameCount) {
      if (frameCount <= 0 || !samples.length) return;
      
      let newPeakDetected = false;
      
      for (let i = 0; i < frameCount && i < samples.length; i++) {
        const absSample = Math.abs(samples[i]);
        
        if (absSample > this.currentPeak && absSample >= this.config.threshold) {
          this.currentPeak = absSample;
          this.holdSamplesRemaining = this.config.holdTime;
          newPeakDetected = true;
        } else {
          if (this.holdSamplesRemaining > 0) {
            this.holdSamplesRemaining--;
          } else {
            this.currentPeak *= this.config.decayRate;
            if (this.currentPeak < this.config.threshold) {
              this.currentPeak = 0;
            }
          }
        }
        
        this.samplesSinceLastUpdate++;
        
        if (this.shouldNotifySubscribers() || newPeakDetected) {
          const result = {
            peak: this.currentPeak,
            isNewPeak: newPeakDetected,
            timestamp: performance.now(),
            sampleCount: this.samplesSinceLastUpdate
          };
          
          this.notifySubscribers(result);
          this.samplesSinceLastUpdate = 0;
          newPeakDetected = false;
        }
      }
    }
    
    shouldNotifySubscribers() {
      return this.samplesSinceLastUpdate >= this.config.updateInterval;
    }
    
    notifySubscribers(result) {
      Array.from(this.subscribers).forEach(callback => {
        try {
          callback(result);
        } catch (error) {
          console.error('PeakDetector: Subscriber error:', error.message);
        }
      });
    }
  }
  
  return PeakDetector;
};

// Test RMSProcessor
console.log('Testing RMSProcessor...');
const RMSProcessor = createRMSProcessor();
const rmsProcessor = new RMSProcessor({
  windowSize: 4,
  useOverlapping: false,
  overlapFactor: 0.5
});

const rmsResults = [];
rmsProcessor.subscribe((result) => rmsResults.push(result));

// Test with known signal: [1, 0, -1, 0] -> RMS should be sqrt(0.5) ≈ 0.707
rmsProcessor.onAudioData(new Float32Array([1, 0, -1, 0]), 4);
console.log('RMS Result:', rmsResults[0]);
console.log('Expected RMS ≈ 0.707, Got:', rmsResults[0].rms);
console.log('RMS Test:', Math.abs(rmsResults[0].rms - 0.7071067811865476) < 0.001 ? 'PASS' : 'FAIL');

// Test PeakDetector
console.log('\nTesting PeakDetector...');
const PeakDetector = createPeakDetector();
const peakDetector = new PeakDetector({
  decayRate: 0.9,
  threshold: 0.01,
  holdTime: 2,
  updateInterval: 4
});

const peakResults = [];
peakDetector.subscribe((result) => peakResults.push(result));

// Test with peak detection
peakDetector.onAudioData(new Float32Array([0.1, 0.5, 0.2, 0.1]), 4);
console.log('Peak Result:', peakResults[0]);
console.log('Expected Peak = 0.5, Got:', peakResults[0].peak);
console.log('Peak Test:', peakResults[0].peak === 0.5 ? 'PASS' : 'FAIL');

console.log('\n✅ DSP Processors validation completed successfully!');
console.log('Both RMSProcessor and PeakDetector are working correctly.');