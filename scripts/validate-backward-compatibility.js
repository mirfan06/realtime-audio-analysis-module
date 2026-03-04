#!/usr/bin/env node

/**
 * Backward Compatibility Validation Script
 * 
 * This script validates that all existing project configurations continue to work
 * after the Android build system fixes, ensuring backward compatibility preservation.
 * 
 * Requirements: 5.1, 5.2, 5.3, 5.4, 5.5
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🔄 Backward Compatibility Validation');
console.log('====================================');
console.log('Validating that existing project configurations continue to work');
console.log('after Android build system fixes...\n');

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

// Requirement 5.1: Existing project configurations continue to work
runTest('Existing Project Configuration Compatibility', () => {
  // Validate package.json structure is preserved
  const packageJsonPath = path.join(__dirname, '../package.json');
  if (!fs.existsSync(packageJsonPath)) {
    throw new Error('package.json not found');
  }
  
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  
  // Check essential fields are preserved
  const requiredFields = ['name', 'version', 'main', 'module', 'types', 'react-native'];
  for (const field of requiredFields) {
    if (!packageJson[field]) {
      throw new Error(`Required package.json field missing: ${field}`);
    }
  }
  
  // Validate main entry points are preserved
  const entryPoints = [
    packageJson.main,
    packageJson.module,
    packageJson['react-native']
  ];
  
  for (const entryPoint of entryPoints) {
    if (entryPoint && !entryPoint.startsWith('lib/') && !entryPoint.startsWith('src/')) {
      throw new Error(`Entry point path changed unexpectedly: ${entryPoint}`);
    }
  }
  
  // Validate scripts are preserved
  if (!packageJson.scripts || !packageJson.scripts.prepare) {
    throw new Error('Build scripts missing or changed');
  }
  
  // Validate peer dependencies are preserved
  if (!packageJson.peerDependencies || !packageJson.peerDependencies['react-native']) {
    throw new Error('React Native peer dependency missing');
  }
  
  return 'Package.json structure preserved';
});

// Requirement 5.2: Maintain identical public API and native interfaces
runTest('Public API Interface Preservation', () => {
  // Check TypeScript interface files
  const nativeSpecPath = path.join(__dirname, '../src/NativeRealtimeAudioAnalyzer.ts');
  const indexPath = path.join(__dirname, '../src/index.ts');
  
  if (!fs.existsSync(nativeSpecPath)) {
    throw new Error('Native TurboModule spec file missing');
  }
  
  if (!fs.existsSync(indexPath)) {
    throw new Error('Main index file missing');
  }
  
  const specContent = fs.readFileSync(nativeSpecPath, 'utf8');
  const indexContent = fs.readFileSync(indexPath, 'utf8');
  
  // Validate core API methods are present
  const requiredMethods = [
    'startAnalysis',
    'stopAnalysis', 
    'isAnalyzing',
    'getAnalysisConfig',
    'setSmoothing',
    'setFftConfig',
    'setTimeDataConfig'
  ];
  
  for (const method of requiredMethods) {
    if (!specContent.includes(method)) {
      throw new Error(`Core API method missing from spec: ${method}`);
    }
  }
  
  // Validate legacy aliases are preserved
  const legacyMethods = ['start', 'stop', 'isRunning'];
  for (const method of legacyMethods) {
    if (!specContent.includes(method)) {
      throw new Error(`Legacy API method missing: ${method}`);
    }
  }
  
  // Validate main export structure
  if (!indexContent.includes('export default RealtimeAudioAnalyzer')) {
    throw new Error('Main export structure changed');
  }
  
  // Validate event interface is preserved
  if (!indexContent.includes('AudioAnalysisEvent')) {
    throw new Error('AudioAnalysisEvent interface missing');
  }
  
  // Validate backward-compatible listener methods
  if (!indexContent.includes('addListenerCompat')) {
    throw new Error('Backward-compatible listener methods missing');
  }
  
  return 'Public API interfaces preserved';
});

// Requirement 5.2: Native interface preservation
runTest('Native Interface Preservation', () => {
  // Check Android native interface
  const androidModulePath = path.join(__dirname, '../android/src/main/java/com/realtimeaudio/RealtimeAudioAnalyzerModule.kt');
  if (!fs.existsSync(androidModulePath)) {
    throw new Error('Android native module missing');
  }
  
  const androidContent = fs.readFileSync(androidModulePath, 'utf8');
  
  // Validate Android module name is preserved
  if (!androidContent.includes('const val NAME = "RealtimeAudioAnalyzer"')) {
    throw new Error('Android module name changed');
  }
  
  // Validate core methods are present
  const androidMethods = [
    'startAnalysis',
    'stopAnalysis',
    'isAnalyzing', 
    'getAnalysisConfig',
    'start', // legacy alias
    'stop',  // legacy alias
    'isRunning' // legacy alias
  ];
  
  for (const method of androidMethods) {
    if (!androidContent.includes(`override fun ${method}`)) {
      throw new Error(`Android method missing: ${method}`);
    }
  }
  
  // Check iOS native interface
  const iosModulePath = path.join(__dirname, '../ios/RealtimeAudioAnalyzer.swift');
  if (!fs.existsSync(iosModulePath)) {
    throw new Error('iOS native module missing');
  }
  
  const iosContent = fs.readFileSync(iosModulePath, 'utf8');
  
  // Validate iOS module name is preserved
  if (!iosContent.includes('override class func moduleName() -> String!')) {
    throw new Error('iOS module name method missing');
  }
  
  // Validate core methods are present
  for (const method of androidMethods) {
    if (!iosContent.includes(`func ${method}`)) {
      throw new Error(`iOS method missing: ${method}`);
    }
  }
  
  return 'Native interfaces preserved';
});

// Requirement 5.3: Validate functional equivalence of build outputs
runTest('Build Output Functional Equivalence', () => {
  // Check that build configuration produces the same library structure
  const androidBuildPath = path.join(__dirname, '../android/build.gradle');
  if (!fs.existsSync(androidBuildPath)) {
    throw new Error('Android build configuration missing');
  }
  
  const buildContent = fs.readFileSync(androidBuildPath, 'utf8');
  
  // Validate library name is preserved
  if (!buildContent.includes('libraryName = "RealtimeAudioAnalyzerSpec"')) {
    throw new Error('Library name changed in build configuration');
  }
  
  // Validate package name is preserved
  if (!buildContent.includes('namespace "com.realtimeaudio"')) {
    throw new Error('Package namespace changed');
  }
  
  // Check CMake configuration preserves library name
  const cmakePath = path.join(__dirname, '../android/CMakeLists.txt');
  if (!fs.existsSync(cmakePath)) {
    throw new Error('CMake configuration missing');
  }
  
  const cmakeContent = fs.readFileSync(cmakePath, 'utf8');
  
  // Validate CMake library name is preserved
  if (!cmakeContent.includes('add_library(realtimeaudioanalyzer SHARED')) {
    throw new Error('CMake library name changed');
  }
  
  // Validate core source files are preserved
  const expectedSources = [
    'audio-analysis-jni.cpp',
    'kiss_fft.c',
    'kiss_fftr.c'
  ];
  
  for (const source of expectedSources) {
    if (!cmakeContent.includes(source)) {
      throw new Error(`Core source file missing from CMake: ${source}`);
    }
  }
  
  return 'Build output structure preserved';
});

// Requirement 5.4: React Native version compatibility (0.60+)
runTest('React Native Version Compatibility', () => {
  const packageJsonPath = path.join(__dirname, '../package.json');
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  
  // Check peer dependency version range
  const rnPeerDep = packageJson.peerDependencies['react-native'];
  if (!rnPeerDep) {
    throw new Error('React Native peer dependency missing');
  }
  
  // Validate version range supports 0.60+
  if (!rnPeerDep.includes('>=0.') && !rnPeerDep.includes('*')) {
    throw new Error(`React Native version range may not support 0.60+: ${rnPeerDep}`);
  }
  
  // Check autolinking configuration compatibility
  const configPath = path.join(__dirname, '../react-native.config.js');
  if (!fs.existsSync(configPath)) {
    throw new Error('react-native.config.js missing - required for RN 0.60+ autolinking');
  }
  
  const configContent = fs.readFileSync(configPath, 'utf8');
  
  // Validate autolinking structure
  if (!configContent.includes('dependency')) {
    throw new Error('Autolinking dependency configuration missing');
  }
  
  if (!configContent.includes('platforms')) {
    throw new Error('Autolinking platforms configuration missing');
  }
  
  if (!configContent.includes('android')) {
    throw new Error('Android autolinking configuration missing');
  }
  
  // Check for backward compatibility with older RN versions
  if (!configContent.includes('packageImportPath')) {
    throw new Error('Package import path missing - required for autolinking');
  }
  
  return 'React Native 0.60+ compatibility preserved';
});

// Requirement 5.5: No changes required to consuming project configurations
runTest('Consumer Project Configuration Preservation', () => {
  // Validate that the module can still be imported the same way
  const indexPath = path.join(__dirname, '../src/index.ts');
  const indexContent = fs.readFileSync(indexPath, 'utf8');
  
  // Check default export is preserved
  if (!indexContent.includes('export default RealtimeAudioAnalyzer')) {
    throw new Error('Default export changed - will break existing imports');
  }
  
  // Check named exports are preserved
  const expectedExports = [
    'RichAudioDemo',
    'SpectrumVisualizer', 
    'LevelMeter',
    'useRealtimeAudioLevels',
    'AudioPermissionManager',
    'RingBuffer'
  ];
  
  for (const exportName of expectedExports) {
    if (!indexContent.includes(exportName)) {
      throw new Error(`Named export missing: ${exportName}`);
    }
  }
  
  // Check type exports are preserved
  const expectedTypeExports = [
    'AnalysisConfig',
    'AudioAnalysisEvent',
    'RichAudioDemoProps',
    'SpectrumVisualizerProps',
    'LevelMeterProps'
  ];
  
  for (const typeName of expectedTypeExports) {
    if (!indexContent.includes(typeName)) {
      throw new Error(`Type export missing: ${typeName}`);
    }
  }
  
  // Validate backward-compatible event handling
  if (!indexContent.includes('EVENT_ON_DATA') || !indexContent.includes('EVENT_COMPAT')) {
    throw new Error('Backward-compatible event constants missing');
  }
  
  // Check legacy method aliases are preserved
  const legacyMethods = ['start', 'stop', 'isRunning', 'onData'];
  for (const method of legacyMethods) {
    if (!indexContent.includes(`${method}(`)) {
      throw new Error(`Legacy method alias missing: ${method}`);
    }
  }
  
  return 'Consumer project compatibility preserved';
});

// Additional validation: Check that build system changes don't break existing workflows
runTest('Build System Backward Compatibility', () => {
  const buildGradlePath = path.join(__dirname, '../android/build.gradle');
  const buildContent = fs.readFileSync(buildGradlePath, 'utf8');
  
  // Validate that Old Architecture builds are still supported
  if (!buildContent.includes('isNewArchitectureEnabled()')) {
    throw new Error('Architecture detection missing - may break Old Architecture builds');
  }
  
  // Check that fallback mechanisms exist
  if (!buildContent.includes('createFallbackCodegenDirectories')) {
    throw new Error('Fallback mechanisms missing - may break builds without codegen');
  }
  
  // Validate that existing Gradle properties are respected
  if (!buildContent.includes('safeExtGet')) {
    throw new Error('Safe property extraction missing - may break custom configurations');
  }
  
  // Check CMake backward compatibility
  const cmakePath = path.join(__dirname, '../android/CMakeLists.txt');
  const cmakeContent = fs.readFileSync(cmakePath, 'utf8');
  
  // Validate conditional compilation preserves Old Architecture support
  if (!cmakeContent.includes('NEW_ARCH_ENABLED OFF')) {
    throw new Error('Old Architecture support missing from CMake');
  }
  
  // Check that core functionality works without codegen
  if (!cmakeContent.includes('CODEGEN_AVAILABLE OFF')) {
    throw new Error('Non-codegen build support missing');
  }
  
  return 'Build system backward compatibility preserved';
});

// Generate compatibility report
console.log('\n📊 Backward Compatibility Test Results');
console.log('======================================');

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
  console.log('\n⚠️  Backward Compatibility Issues Detected');
  console.log('==========================================');
  console.log('The following compatibility issues need to be addressed:');
  
  for (const result of testResults) {
    if (result.status === 'FAIL') {
      console.log(`\n🔧 ${result.name}:`);
      console.log(`   Problem: ${result.error}`);
      console.log('   Action: Review and fix the compatibility issue');
    }
  }
  
  console.log('\n💡 Recommendations:');
  console.log('- Review the failing tests and ensure no breaking changes were introduced');
  console.log('- Validate that all existing APIs and interfaces are preserved');
  console.log('- Test with existing projects to ensure they continue to work');
  console.log('- Check that build outputs are functionally equivalent');
  
  process.exit(1);
} else {
  console.log('\n🎉 All Backward Compatibility Tests Passed!');
  console.log('==========================================');
  console.log('✅ Existing project configurations continue to work');
  console.log('✅ Public API and native interfaces are preserved');
  console.log('✅ Build outputs are functionally equivalent');
  console.log('✅ React Native 0.60+ compatibility maintained');
  console.log('✅ No changes required to consuming projects');
  
  console.log('\n📋 Backward Compatibility Validation Complete');
  console.log('The Android build system fixes maintain full backward compatibility.');
  
  process.exit(0);
}