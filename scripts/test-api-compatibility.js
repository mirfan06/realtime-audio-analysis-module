#!/usr/bin/env node

/**
 * API Compatibility Test Suite
 * 
 * This script tests that the public API remains identical after build system changes,
 * ensuring that existing code using the module continues to work without modifications.
 * 
 * Requirements: 5.2 - Maintain identical public API and native interfaces
 */

const fs = require('fs');
const path = require('path');

console.log('🔌 API Compatibility Test Suite');
console.log('===============================');
console.log('Testing that public API remains identical after build system changes...\n');

// Test results tracking
const testResults = [];

function runTest(name, testFn) {
  try {
    console.log(`🧪 Testing: ${name}`);
    const result = testFn();
    testResults.push({ name, status: 'PASS', result });
    console.log(`✅ PASS: ${name}\n`);
    return true;
  } catch (error) {
    testResults.push({ name, status: 'FAIL', error: error.message });
    console.log(`❌ FAIL: ${name}`);
    console.log(`   Error: ${error.message}\n`);
    return false;
  }
}

// Test 1: Core API Method Signatures
runTest('Core API Method Signatures', () => {
  const specPath = path.join(__dirname, '../src/NativeRealtimeAudioAnalyzer.ts');
  const specContent = fs.readFileSync(specPath, 'utf8');
  
  // Define expected method signatures
  const expectedMethods = [
    {
      name: 'startAnalysis',
      signature: 'startAnalysis(config: AnalysisConfig): Promise<void>',
      pattern: /startAnalysis\s*\(\s*config\s*:\s*AnalysisConfig\s*\)\s*:\s*Promise<void>/
    },
    {
      name: 'stopAnalysis', 
      signature: 'stopAnalysis(): Promise<void>',
      pattern: /stopAnalysis\s*\(\s*\)\s*:\s*Promise<void>/
    },
    {
      name: 'isAnalyzing',
      signature: 'isAnalyzing(): Promise<boolean>',
      pattern: /isAnalyzing\s*\(\s*\)\s*:\s*Promise<boolean>/
    },
    {
      name: 'getAnalysisConfig',
      signature: 'getAnalysisConfig(): Promise<AnalysisConfig>',
      pattern: /getAnalysisConfig\s*\(\s*\)\s*:\s*Promise<AnalysisConfig>/
    },
    {
      name: 'setSmoothing',
      signature: 'setSmoothing(enabled: boolean, factor: number): Promise<void>',
      pattern: /setSmoothing\s*\(\s*enabled\s*:\s*boolean\s*,\s*factor\s*:\s*number\s*\)\s*:\s*Promise<void>/
    },
    {
      name: 'setFftConfig',
      signature: 'setFftConfig(fftSize: number, downsampleBins: number): Promise<void>',
      pattern: /setFftConfig\s*\(\s*fftSize\s*:\s*number\s*,\s*downsampleBins\s*:\s*number\s*\)\s*:\s*Promise<void>/
    },
    {
      name: 'setTimeDataConfig',
      signature: 'setTimeDataConfig(enabled: boolean): Promise<void>',
      pattern: /setTimeDataConfig\s*\(\s*enabled\s*:\s*boolean\s*\)\s*:\s*Promise<void>/
    }
  ];
  
  const missingMethods = [];
  for (const method of expectedMethods) {
    if (!method.pattern.test(specContent)) {
      missingMethods.push(method.name);
    }
  }
  
  if (missingMethods.length > 0) {
    throw new Error(`Core API methods missing or changed: ${missingMethods.join(', ')}`);
  }
  
  return `All ${expectedMethods.length} core API methods have correct signatures`;
});

// Test 2: Legacy API Aliases
runTest('Legacy API Aliases', () => {
  const specPath = path.join(__dirname, '../src/NativeRealtimeAudioAnalyzer.ts');
  const specContent = fs.readFileSync(specPath, 'utf8');
  
  const legacyMethods = [
    {
      name: 'start',
      signature: 'start(options: AnalysisConfig): Promise<void>',
      pattern: /start\s*\(\s*options\s*:\s*AnalysisConfig\s*\)\s*:\s*Promise<void>/
    },
    {
      name: 'stop',
      signature: 'stop(): Promise<void>',
      pattern: /stop\s*\(\s*\)\s*:\s*Promise<void>/
    },
    {
      name: 'isRunning',
      signature: 'isRunning(): Promise<boolean>',
      pattern: /isRunning\s*\(\s*\)\s*:\s*Promise<boolean>/
    }
  ];
  
  const missingLegacyMethods = [];
  for (const method of legacyMethods) {
    if (!method.pattern.test(specContent)) {
      missingLegacyMethods.push(method.name);
    }
  }
  
  if (missingLegacyMethods.length > 0) {
    throw new Error(`Legacy API methods missing: ${missingLegacyMethods.join(', ')}`);
  }
  
  return `All ${legacyMethods.length} legacy API aliases preserved`;
});

// Test 3: AnalysisConfig Interface
runTest('AnalysisConfig Interface', () => {
  const specPath = path.join(__dirname, '../src/NativeRealtimeAudioAnalyzer.ts');
  const specContent = fs.readFileSync(specPath, 'utf8');
  
  // Check AnalysisConfig type definition
  if (!specContent.includes('export type AnalysisConfig')) {
    throw new Error('AnalysisConfig type export missing');
  }
  
  const expectedConfigFields = [
    'fftSize?',
    'sampleRate?', 
    'windowFunction?',
    'smoothing?',
    'enableTimeData?'
  ];
  
  const missingFields = [];
  for (const field of expectedConfigFields) {
    if (!specContent.includes(field)) {
      missingFields.push(field);
    }
  }
  
  if (missingFields.length > 0) {
    throw new Error(`AnalysisConfig fields missing: ${missingFields.join(', ')}`);
  }
  
  // Check window function options
  const windowFunctionPattern = /'hanning'\s*\|\s*'hamming'\s*\|\s*'blackman'\s*\|\s*'rectangular'/;
  if (!windowFunctionPattern.test(specContent)) {
    throw new Error('Window function options missing or changed');
  }
  
  return 'AnalysisConfig interface preserved with all expected fields';
});

// Test 4: Main Export Structure
runTest('Main Export Structure', () => {
  const indexPath = path.join(__dirname, '../src/index.ts');
  const indexContent = fs.readFileSync(indexPath, 'utf8');
  
  // Check default export
  if (!indexContent.includes('export default RealtimeAudioAnalyzer')) {
    throw new Error('Default export missing or changed');
  }
  
  // Check main object structure - simplified check
  const expectedMainMethods = [
    'startAnalysis',
    'stopAnalysis',
    'isAnalyzing',
    'getAnalysisConfig',
    'setSmoothing',
    'setFftConfig', 
    'setTimeDataConfig',
    'start', // legacy
    'stop', // legacy
    'isRunning', // legacy
    'onData',
    'addListener',
    'removeListeners',
    'removeSubscription'
  ];
  
  // Check that the RealtimeAudioAnalyzer object contains all expected methods
  const objectStart = indexContent.indexOf('const RealtimeAudioAnalyzer = {');
  const objectEnd = indexContent.indexOf('};', objectStart);
  
  if (objectStart === -1 || objectEnd === -1) {
    throw new Error('RealtimeAudioAnalyzer object definition not found');
  }
  
  const objectContent = indexContent.substring(objectStart, objectEnd);
  
  const missingMainMethods = [];
  for (const method of expectedMainMethods) {
    // Check if method exists in the object (either as function or property)
    if (!objectContent.includes(method)) {
      missingMainMethods.push(method);
    }
  }
  
  if (missingMainMethods.length > 0) {
    throw new Error(`Main export methods missing: ${missingMainMethods.join(', ')}`);
  }
  
  return `Main export structure preserved with ${expectedMainMethods.length} methods`;
});

// Test 5: Event Interface
runTest('Event Interface', () => {
  const indexPath = path.join(__dirname, '../src/index.ts');
  const indexContent = fs.readFileSync(indexPath, 'utf8');
  
  // Check AudioAnalysisEvent interface
  if (!indexContent.includes('export interface AudioAnalysisEvent')) {
    throw new Error('AudioAnalysisEvent interface missing');
  }
  
  const expectedEventFields = [
    'frequencyData: number[]',
    'timeData: number[]',
    'volume: number',
    'peak: number', 
    'timestamp: number',
    'rms?: number',
    'fft?: number[]'
  ];
  
  const missingEventFields = [];
  for (const field of expectedEventFields) {
    if (!indexContent.includes(field)) {
      missingEventFields.push(field);
    }
  }
  
  if (missingEventFields.length > 0) {
    throw new Error(`AudioAnalysisEvent fields missing: ${missingEventFields.join(', ')}`);
  }
  
  return 'AudioAnalysisEvent interface preserved with all expected fields';
});

// Test 6: Event Constants
runTest('Event Constants', () => {
  const indexPath = path.join(__dirname, '../src/index.ts');
  const indexContent = fs.readFileSync(indexPath, 'utf8');
  
  // Check event constants
  const expectedConstants = [
    "EVENT_ON_DATA = 'RealtimeAudioAnalyzer:onData'",
    "EVENT_COMPAT = 'AudioAnalysisData'"
  ];
  
  const missingConstants = [];
  for (const constant of expectedConstants) {
    if (!indexContent.includes(constant)) {
      missingConstants.push(constant);
    }
  }
  
  if (missingConstants.length > 0) {
    throw new Error(`Event constants missing: ${missingConstants.join(', ')}`);
  }
  
  return 'Event constants preserved for backward compatibility';
});

// Test 7: Demo Component Exports
runTest('Demo Component Exports', () => {
  const indexPath = path.join(__dirname, '../src/index.ts');
  const indexContent = fs.readFileSync(indexPath, 'utf8');
  
  const expectedDemoExports = [
    'RichAudioDemo',
    'SpectrumVisualizer',
    'LevelMeter',
    'useRealtimeAudioLevels',
    'AudioPermissionManager',
    'RingBuffer'
  ];
  
  const missingDemoExports = [];
  for (const exportName of expectedDemoExports) {
    if (!indexContent.includes(exportName)) {
      missingDemoExports.push(exportName);
    }
  }
  
  if (missingDemoExports.length > 0) {
    throw new Error(`Demo component exports missing: ${missingDemoExports.join(', ')}`);
  }
  
  return `All ${expectedDemoExports.length} demo component exports preserved`;
});

// Test 8: Type Exports
runTest('Type Exports', () => {
  const indexPath = path.join(__dirname, '../src/index.ts');
  const indexContent = fs.readFileSync(indexPath, 'utf8');
  
  const expectedTypeExports = [
    'AnalysisConfig',
    'RichAudioDemoProps',
    'SpectrumVisualizerProps', 
    'LevelMeterProps',
    'AudioLevelsHook',
    'PermissionStatus',
    'AnalysisConfig as DemoAnalysisConfig'
  ];
  
  const missingTypeExports = [];
  for (const typeName of expectedTypeExports) {
    if (!indexContent.includes(typeName)) {
      missingTypeExports.push(typeName);
    }
  }
  
  if (missingTypeExports.length > 0) {
    throw new Error(`Type exports missing: ${missingTypeExports.join(', ')}`);
  }
  
  return `All ${expectedTypeExports.length} type exports preserved`;
});

// Test 9: Backward Compatible Event Handling
runTest('Backward Compatible Event Handling', () => {
  const indexPath = path.join(__dirname, '../src/index.ts');
  const indexContent = fs.readFileSync(indexPath, 'utf8');
  
  // Check addListenerCompat function
  if (!indexContent.includes('function addListenerCompat')) {
    throw new Error('addListenerCompat function missing');
  }
  
  // Check removeListenersCompat function
  if (!indexContent.includes('function removeListenersCompat')) {
    throw new Error('removeListenersCompat function missing');
  }
  
  // Check dual signature support
  if (!indexContent.includes('eventOrListener: string | ((e: AudioAnalysisEvent) => void)')) {
    throw new Error('Dual signature event listener support missing');
  }
  
  // Check error handling for invalid listeners
  if (!indexContent.includes('listener must be a function')) {
    throw new Error('Event listener validation missing');
  }
  
  return 'Backward compatible event handling preserved';
});

// Test 10: Error Handling Preservation
runTest('Error Handling Preservation', () => {
  const indexPath = path.join(__dirname, '../src/index.ts');
  const indexContent = fs.readFileSync(indexPath, 'utf8');
  
  // Check LINKING_ERROR constant
  if (!indexContent.includes('LINKING_ERROR')) {
    throw new Error('LINKING_ERROR constant missing');
  }
  
  // Check legacy module fallback
  if (!indexContent.includes('getLegacyModule')) {
    throw new Error('Legacy module fallback missing');
  }
  
  // Check module resolution logic
  if (!indexContent.includes('turboModule ?? legacyModule')) {
    throw new Error('Module resolution logic changed');
  }
  
  // Check error message for missing module
  if (!indexContent.includes('Available NativeModules')) {
    throw new Error('Debug error message missing');
  }
  
  return 'Error handling and fallback mechanisms preserved';
});

// Generate API compatibility report
console.log('\n📊 API Compatibility Test Results');
console.log('=================================');

let passCount = 0;
let failCount = 0;

for (const result of testResults) {
  if (result.status === 'PASS') {
    passCount++;
    console.log(`✅ ${result.name}`);
    if (result.result) {
      console.log(`   ${result.result}`);
    }
  } else {
    failCount++;
    console.log(`❌ ${result.name}`);
    console.log(`   Error: ${result.error}`);
  }
}

console.log(`\n📈 Summary: ${passCount} passed, ${failCount} failed`);

if (failCount > 0) {
  console.log('\n⚠️  API Compatibility Issues Detected');
  console.log('====================================');
  console.log('The following API compatibility issues need to be addressed:');
  
  for (const result of testResults) {
    if (result.status === 'FAIL') {
      console.log(`\n🔧 ${result.name}:`);
      console.log(`   Problem: ${result.error}`);
      console.log('   Impact: Existing code using this API will break');
      console.log('   Action: Restore the missing/changed API element');
    }
  }
  
  console.log('\n💡 Critical Actions Required:');
  console.log('- Restore all missing API methods and interfaces');
  console.log('- Ensure method signatures match exactly');
  console.log('- Preserve all type definitions and exports');
  console.log('- Maintain backward-compatible event handling');
  console.log('- Test with existing consumer code to verify compatibility');
  
  process.exit(1);
} else {
  console.log('\n🎉 All API Compatibility Tests Passed!');
  console.log('=====================================');
  console.log('✅ Core API method signatures preserved');
  console.log('✅ Legacy API aliases maintained');
  console.log('✅ AnalysisConfig interface unchanged');
  console.log('✅ Main export structure preserved');
  console.log('✅ Event interfaces and constants maintained');
  console.log('✅ Demo component exports preserved');
  console.log('✅ Type exports unchanged');
  console.log('✅ Backward compatible event handling maintained');
  console.log('✅ Error handling and fallbacks preserved');
  
  console.log('\n📋 API Compatibility Validation Complete');
  console.log('The public API remains identical after build system changes.');
  console.log('Existing code will continue to work without modifications.');
  
  process.exit(0);
}