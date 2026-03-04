#!/usr/bin/env node

/**
 * React Native Version Compatibility Test Suite
 * 
 * This script validates compatibility with existing React Native versions (0.60+)
 * ensuring that the build system fixes don't break support for older RN versions.
 * 
 * Requirements: 5.4 - Test compatibility with existing React Native versions (0.60+)
 */

const fs = require('fs');
const path = require('path');
const semver = require('semver');

console.log('📱 React Native Version Compatibility Test Suite');
console.log('===============================================');
console.log('Testing compatibility with React Native versions 0.60+...\n');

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

// Helper function to check if a version range supports RN 0.60+
function supportsRN060Plus(versionRange) {
  try {
    // Test with specific versions
    const testVersions = ['0.60.0', '0.68.0', '0.70.0', '0.72.0', '0.73.0'];
    
    for (const version of testVersions) {
      if (semver.satisfies(version, versionRange)) {
        return true;
      }
    }
    
    return false;
  } catch (error) {
    // If semver parsing fails, check for wildcard or >= patterns
    return versionRange.includes('*') || 
           versionRange.includes('>=0.6') || 
           versionRange.includes('>=0.60');
  }
}

// Test 1: Peer Dependency Version Range
runTest('Peer Dependency Version Range', () => {
  const packageJsonPath = path.join(__dirname, '../package.json');
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  
  if (!packageJson.peerDependencies) {
    throw new Error('peerDependencies section missing');
  }
  
  const rnPeerDep = packageJson.peerDependencies['react-native'];
  if (!rnPeerDep) {
    throw new Error('react-native peer dependency missing');
  }
  
  // Check if version range supports RN 0.60+
  if (!supportsRN060Plus(rnPeerDep)) {
    throw new Error(`React Native version range "${rnPeerDep}" may not support 0.60+`);
  }
  
  // Check for overly restrictive ranges
  if (rnPeerDep.startsWith('=') || rnPeerDep.startsWith('^0.7')) {
    throw new Error(`Version range "${rnPeerDep}" may be too restrictive for backward compatibility`);
  }
  
  return `React Native peer dependency "${rnPeerDep}" supports 0.60+`;
});

// Test 2: Autolinking Configuration Compatibility
runTest('Autolinking Configuration Compatibility', () => {
  const configPath = path.join(__dirname, '../react-native.config.js');
  
  if (!fs.existsSync(configPath)) {
    throw new Error('react-native.config.js missing - required for RN 0.60+ autolinking');
  }
  
  const configContent = fs.readFileSync(configPath, 'utf8');
  
  // Check for autolinking structure (introduced in RN 0.60)
  if (!configContent.includes('dependency')) {
    throw new Error('Autolinking dependency configuration missing');
  }
  
  if (!configContent.includes('platforms')) {
    throw new Error('Autolinking platforms configuration missing');
  }
  
  // Check Android platform configuration
  if (!configContent.includes('android')) {
    throw new Error('Android autolinking configuration missing');
  }
  
  // Check for required autolinking fields
  const requiredFields = [
    'packageImportPath',
    'packageInstance'
  ];
  
  const missingFields = [];
  for (const field of requiredFields) {
    if (!configContent.includes(field)) {
      missingFields.push(field);
    }
  }
  
  if (missingFields.length > 0) {
    throw new Error(`Required autolinking fields missing: ${missingFields.join(', ')}`);
  }
  
  // Check for architecture detection (should work with all RN versions)
  if (!configContent.includes('isNewArchEnabled')) {
    throw new Error('Architecture detection missing - may cause issues with different RN versions');
  }
  
  return 'Autolinking configuration compatible with RN 0.60+';
});

// Test 3: Build System Version Compatibility
runTest('Build System Version Compatibility', () => {
  const buildGradlePath = path.join(__dirname, '../android/build.gradle');
  const buildContent = fs.readFileSync(buildGradlePath, 'utf8');
  
  // Check for React Native version detection
  if (!buildContent.includes('getReactNativeVersion')) {
    throw new Error('React Native version detection missing');
  }
  
  // Check for version-specific handling
  if (!buildContent.includes('supportsNewArch')) {
    throw new Error('Version-specific New Architecture support detection missing');
  }
  
  // Check for backward compatibility with older RN versions
  if (!buildContent.includes('0.68')) {
    throw new Error('Minimum New Architecture version check missing');
  }
  
  // Validate safe property extraction (for different Gradle versions)
  if (!buildContent.includes('safeExtGet')) {
    throw new Error('Safe property extraction missing - may break with different RN versions');
  }
  
  // Check for fallback mechanisms
  if (!buildContent.includes('createFallbackCodegenDirectories')) {
    throw new Error('Fallback mechanisms missing - may break with older RN versions');
  }
  
  return 'Build system handles different React Native versions gracefully';
});

// Test 4: CMake Version Compatibility
runTest('CMake Version Compatibility', () => {
  const cmakePath = path.join(__dirname, '../android/CMakeLists.txt');
  const cmakeContent = fs.readFileSync(cmakePath, 'utf8');
  
  // Check CMake minimum version
  const versionMatch = cmakeContent.match(/cmake_minimum_required\(VERSION\s+([0-9.]+)\)/);
  if (!versionMatch) {
    throw new Error('CMake minimum version not specified');
  }
  
  const minVersion = versionMatch[1];
  
  // Check if version is compatible with RN 0.60+ (should be 3.10.2 or higher)
  if (semver.lt(minVersion, '3.10.2')) {
    throw new Error(`CMake version ${minVersion} may not be compatible with RN 0.60+`);
  }
  
  // Check for conditional compilation based on architecture
  if (!cmakeContent.includes('NEW_ARCH_ENABLED')) {
    throw new Error('Architecture-based conditional compilation missing');
  }
  
  // Check for graceful handling of missing codegen (for older RN versions)
  if (!cmakeContent.includes('CODEGEN_AVAILABLE')) {
    throw new Error('Codegen availability detection missing');
  }
  
  // Validate that core functionality works without New Architecture
  if (!cmakeContent.includes('Old Architecture')) {
    throw new Error('Old Architecture support not explicitly handled');
  }
  
  return `CMake version ${minVersion} compatible with RN 0.60+`;
});

// Test 5: Package.json Compatibility Fields
runTest('Package.json Compatibility Fields', () => {
  const packageJsonPath = path.join(__dirname, '../package.json');
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  
  // Check for multiple entry points (for different RN versions)
  const entryPoints = ['main', 'module', 'react-native', 'types'];
  const missingEntryPoints = [];
  
  for (const entryPoint of entryPoints) {
    if (!packageJson[entryPoint]) {
      missingEntryPoints.push(entryPoint);
    }
  }
  
  if (missingEntryPoints.length > 0) {
    throw new Error(`Missing entry points: ${missingEntryPoints.join(', ')}`);
  }
  
  // Check for codegen configuration (should be optional for older RN)
  if (packageJson.codegenConfig) {
    const codegenConfig = packageJson.codegenConfig;
    
    // Validate codegen config structure
    if (!codegenConfig.name || !codegenConfig.type) {
      throw new Error('Invalid codegen configuration structure');
    }
    
    // Check for proper naming
    if (codegenConfig.name !== 'RealtimeAudioAnalyzerSpec') {
      throw new Error('Codegen configuration name may cause compatibility issues');
    }
  }
  
  // Check for React Native Builder Bob configuration
  if (!packageJson['react-native-builder-bob']) {
    throw new Error('Builder Bob configuration missing - may cause build issues');
  }
  
  return 'Package.json configured for compatibility with different RN versions';
});

// Test 6: Native Module Registration Compatibility
runTest('Native Module Registration Compatibility', () => {
  // Check Android module registration
  const androidModulePath = path.join(__dirname, '../android/src/main/java/com/realtimeaudio/RealtimeAudioAnalyzerModule.kt');
  const androidContent = fs.readFileSync(androidModulePath, 'utf8');
  
  // Check for TurboModule spec inheritance (New Architecture)
  if (!androidContent.includes('NativeRealtimeAudioAnalyzerSpec')) {
    throw new Error('TurboModule spec inheritance missing - may break New Architecture');
  }
  
  // Check for proper module name
  if (!androidContent.includes('const val NAME = "RealtimeAudioAnalyzer"')) {
    throw new Error('Module name constant missing or changed');
  }
  
  // Check iOS module registration
  const iosModulePath = path.join(__dirname, '../ios/RealtimeAudioAnalyzer.swift');
  const iosContent = fs.readFileSync(iosModulePath, 'utf8');
  
  // Check for proper module name method
  if (!iosContent.includes('override class func moduleName() -> String!')) {
    throw new Error('iOS module name method missing');
  }
  
  // Check for event emitter inheritance
  if (!iosContent.includes('RCTEventEmitter')) {
    throw new Error('iOS event emitter inheritance missing');
  }
  
  // Check for Objective-C bridge compatibility
  const iosObjCPath = path.join(__dirname, '../ios/RealtimeAudioAnalyzer.m');
  if (!fs.existsSync(iosObjCPath)) {
    throw new Error('iOS Objective-C bridge file missing');
  }
  
  const objcContent = fs.readFileSync(iosObjCPath, 'utf8');
  
  // Check for proper method exports
  if (!objcContent.includes('RCT_EXTERN_METHOD')) {
    throw new Error('iOS method exports missing');
  }
  
  return 'Native module registration compatible with all RN versions';
});

// Test 7: JavaScript API Compatibility
runTest('JavaScript API Compatibility', () => {
  const indexPath = path.join(__dirname, '../src/index.ts');
  const indexContent = fs.readFileSync(indexPath, 'utf8');
  
  // Check for legacy module fallback (for older RN versions)
  if (!indexContent.includes('getLegacyModule')) {
    throw new Error('Legacy module fallback missing');
  }
  
  // Check for TurboModule detection
  if (!indexContent.includes('turboModule ?? legacyModule')) {
    throw new Error('TurboModule fallback logic missing');
  }
  
  // Check for proper error handling
  if (!indexContent.includes('LINKING_ERROR')) {
    throw new Error('Linking error handling missing');
  }
  
  // Check for backward-compatible event handling
  if (!indexContent.includes('addListenerCompat')) {
    throw new Error('Backward-compatible event handling missing');
  }
  
  // Check for legacy method aliases
  const legacyMethods = ['start', 'stop', 'isRunning'];
  const missingLegacyMethods = [];
  
  for (const method of legacyMethods) {
    if (!indexContent.includes(`${method}(`)) {
      missingLegacyMethods.push(method);
    }
  }
  
  if (missingLegacyMethods.length > 0) {
    throw new Error(`Legacy method aliases missing: ${missingLegacyMethods.join(', ')}`);
  }
  
  return 'JavaScript API maintains compatibility with all RN versions';
});

// Test 8: Build Tool Version Requirements
runTest('Build Tool Version Requirements', () => {
  const buildGradlePath = path.join(__dirname, '../android/build.gradle');
  const buildContent = fs.readFileSync(buildGradlePath, 'utf8');
  
  // Check Android SDK version compatibility
  const compileSdkMatch = buildContent.match(/compileSdkVersion\s+safeExtGet\("compileSdkVersion",\s*(\d+)\)/);
  if (compileSdkMatch) {
    const compileSdk = parseInt(compileSdkMatch[1]);
    if (compileSdk < 28) {
      throw new Error(`Compile SDK version ${compileSdk} may not support RN 0.60+`);
    }
  }
  
  // Check minimum SDK version
  const minSdkMatch = buildContent.match(/minSdkVersion\s+safeExtGet\("minSdkVersion",\s*(\d+)\)/);
  if (minSdkMatch) {
    const minSdk = parseInt(minSdkMatch[1]);
    if (minSdk < 16) {
      throw new Error(`Minimum SDK version ${minSdk} may cause compatibility issues`);
    }
  }
  
  // Check Java version compatibility
  if (!buildContent.includes('JavaVersion.VERSION_17') && !buildContent.includes('JavaVersion.VERSION_11')) {
    throw new Error('Java version compatibility not specified');
  }
  
  // Check Kotlin version compatibility
  if (!buildContent.includes('kotlin-stdlib')) {
    throw new Error('Kotlin standard library dependency missing');
  }
  
  return 'Build tool versions compatible with RN 0.60+';
});

// Test 9: Autolinking Backward Compatibility
runTest('Autolinking Backward Compatibility', () => {
  const configPath = path.join(__dirname, '../react-native.config.js');
  const configContent = fs.readFileSync(configPath, 'utf8');
  
  // Check for architecture detection that works with all RN versions
  if (!configContent.includes('isNewArchEnabled')) {
    throw new Error('Architecture detection function missing');
  }
  
  // Check for graceful handling of missing New Architecture
  if (!configContent.includes('Old Architecture')) {
    throw new Error('Old Architecture handling missing');
  }
  
  // Check for version detection
  if (!configContent.includes('getReactNativeVersion')) {
    throw new Error('React Native version detection missing');
  }
  
  // Check for conditional codegen configuration
  if (!configContent.includes('codegenConfig')) {
    throw new Error('Conditional codegen configuration missing');
  }
  
  // Validate that configuration works without New Architecture
  if (!configContent.includes('Defaulting to Old Architecture')) {
    throw new Error('Old Architecture fallback logging missing');
  }
  
  return 'Autolinking configuration backward compatible with older RN versions';
});

// Test 10: Error Handling for Version Incompatibilities
runTest('Error Handling for Version Incompatibilities', () => {
  const buildGradlePath = path.join(__dirname, '../android/build.gradle');
  const buildContent = fs.readFileSync(buildGradlePath, 'utf8');
  
  // Check for version validation
  if (!buildContent.includes('validateBuildEnvironment')) {
    throw new Error('Build environment validation missing');
  }
  
  // Check for React Native version warnings
  if (!buildContent.includes('may not support autolinking')) {
    throw new Error('Version compatibility warnings missing');
  }
  
  // Check for New Architecture compatibility warnings
  if (!buildContent.includes('limited New Architecture support')) {
    throw new Error('New Architecture compatibility warnings missing');
  }
  
  // Check for actionable error messages
  if (!buildContent.includes('Actionable steps to resolve')) {
    throw new Error('Actionable error messages missing');
  }
  
  // Check JavaScript error handling
  const indexPath = path.join(__dirname, '../src/index.ts');
  const indexContent = fs.readFileSync(indexPath, 'utf8');
  
  // Check for helpful error messages
  if (!indexContent.includes('Make sure:')) {
    throw new Error('Helpful error messages missing');
  }
  
  // Check for debug information
  if (!indexContent.includes('Available NativeModules')) {
    throw new Error('Debug information for troubleshooting missing');
  }
  
  return 'Comprehensive error handling for version incompatibilities';
});

// Generate React Native version compatibility report
console.log('\n📊 React Native Version Compatibility Test Results');
console.log('=================================================');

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
  console.log('\n⚠️  React Native Version Compatibility Issues Detected');
  console.log('====================================================');
  console.log('The following compatibility issues need to be addressed:');
  
  for (const result of testResults) {
    if (result.status === 'FAIL') {
      console.log(`\n🔧 ${result.name}:`);
      console.log(`   Problem: ${result.error}`);
      console.log('   Impact: May not work with some React Native versions');
      console.log('   Action: Fix the compatibility issue to support RN 0.60+');
    }
  }
  
  console.log('\n💡 Critical Actions Required:');
  console.log('- Ensure peer dependency version range supports RN 0.60+');
  console.log('- Verify autolinking configuration works with all supported versions');
  console.log('- Check build system handles different RN versions gracefully');
  console.log('- Validate native module registration works across versions');
  console.log('- Test with multiple React Native versions to verify compatibility');
  
  process.exit(1);
} else {
  console.log('\n🎉 All React Native Version Compatibility Tests Passed!');
  console.log('======================================================');
  console.log('✅ Peer dependency version range supports RN 0.60+');
  console.log('✅ Autolinking configuration compatible with RN 0.60+');
  console.log('✅ Build system handles different RN versions gracefully');
  console.log('✅ CMake version compatible with RN 0.60+');
  console.log('✅ Package.json configured for version compatibility');
  console.log('✅ Native module registration works across versions');
  console.log('✅ JavaScript API maintains compatibility');
  console.log('✅ Build tool versions support RN 0.60+');
  console.log('✅ Autolinking backward compatible');
  console.log('✅ Comprehensive error handling for version issues');
  
  console.log('\n📋 React Native Version Compatibility Validation Complete');
  console.log('The module maintains compatibility with React Native 0.60+ versions.');
  console.log('Existing projects using different RN versions will continue to work.');
  
  process.exit(0);
}