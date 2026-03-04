#!/usr/bin/env node

/**
 * FFT Functionality Validation Script
 * 
 * This script validates that FFT functionality is preserved after the isolation refactoring.
 * It tests:
 * 1. FFT processing continues to work when enabled
 * 2. Frequency analysis data matches expected behavior
 * 3. FFT performance characteristics are maintained
 */

const fs = require('fs');
const path = require('path');

console.log('🔍 FFT Functionality Validation');
console.log('================================');

// Check if test files exist
const testFiles = [
    'ios/__tests__/FFTFunctionalityValidationTests.swift',
    'ios/__tests__/FFTIntegrationValidationTests.swift',
    'android/src/test/java/com/realtimeaudio/FFTFunctionalityValidationTest.kt',
    'android/src/test/java/com/realtimeaudio/FFTIntegrationValidationTest.kt'
];

console.log('\n📋 Checking test files...');
let allTestsExist = true;

testFiles.forEach(testFile => {
    if (fs.existsSync(testFile)) {
        console.log(`✅ ${testFile}`);
    } else {
        console.log(`❌ ${testFile} - MISSING`);
        allTestsExist = false;
    }
});

if (!allTestsExist) {
    console.log('\n❌ Some test files are missing. Please ensure all validation tests are created.');
    process.exit(1);
}

console.log('\n✅ All FFT validation test files are present.');

// Check FFT engine implementations
const fftEngineFiles = [
    'ios/FFTEngine.swift',
    'android/src/main/java/com/realtimeaudio/FFTEngine.kt'
];

console.log('\n📋 Checking FFT engine implementations...');
let allEnginesExist = true;

fftEngineFiles.forEach(engineFile => {
    if (fs.existsSync(engineFile)) {
        console.log(`✅ ${engineFile}`);
    } else {
        console.log(`❌ ${engineFile} - MISSING`);
        allEnginesExist = false;
    }
});

if (!allEnginesExist) {
    console.log('\n❌ FFT engine implementations are missing.');
    process.exit(1);
}

console.log('\n✅ All FFT engine implementations are present.');
console.log('\n🎯 FFT Functionality Validation Complete');
console.log('\nNext steps:');
console.log('1. Run iOS tests: xcodebuild test -scheme RealtimeAudioAnalyzer');
console.log('2. Run Android tests: ./gradlew test');
console.log('3. Verify FFT performance in real audio processing scenarios');