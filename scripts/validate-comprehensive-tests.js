#!/usr/bin/env node

/**
 * Simple validation script for comprehensive build system tests
 * Tests core functionality without running the full test suite
 */

const fs = require('fs');
const path = require('path');

console.log('🧪 Validating Comprehensive Build System Tests');
console.log('==============================================');

let testsPassed = 0;
let testsFailed = 0;

function runTest(testName, testFn) {
  try {
    console.log(`\n🔍 Testing: ${testName}`);
    const result = testFn();
    console.log(`✅ PASS: ${result}`);
    testsPassed++;
    return true;
  } catch (error) {
    console.log(`❌ FAIL: ${error.message}`);
    testsFailed++;
    return false;
  }
}

// Test 1: Validate test files exist
runTest('Test Files Exist', () => {
  const testFiles = [
    'scripts/comprehensive-build-system-tests.js',
    'scripts/build-system-test-configurations.js',
    'scripts/build-system-integration-tests.js',
    'scripts/run-comprehensive-build-system-tests.js'
  ];
  
  for (const file of testFiles) {
    if (!fs.existsSync(file)) {
      throw new Error(`Test file missing: ${file}`);
    }
  }
  
  return `All ${testFiles.length} test files exist`;
});

// Test 2: Validate test modules can be loaded
runTest('Test Modules Load', () => {
  const { ComprehensiveBuildSystemTester } = require('./comprehensive-build-system-tests.js');
  const { BuildSystemTestConfigurations } = require('./build-system-test-configurations.js');
  const { BuildSystemIntegrationTester } = require('./build-system-integration-tests.js');
  
  if (!ComprehensiveBuildSystemTester || !BuildSystemTestConfigurations || !BuildSystemIntegrationTester) {
    throw new Error('Test modules failed to load properly');
  }
  
  return 'All test modules loaded successfully';
});

// Test 3: Validate architecture detection works
runTest('Architecture Detection', () => {
  // Test Old Architecture
  process.env.RCT_NEW_ARCH_ENABLED = '0';
  delete require.cache[require.resolve('../react-native.config.js')];
  const oldConfig = require('../react-native.config.js');
  
  if (oldConfig.dependency?.platforms?.android?.codegenConfig) {
    throw new Error('Old Architecture should not have codegen config');
  }
  
  // Test New Architecture
  process.env.RCT_NEW_ARCH_ENABLED = '1';
  delete require.cache[require.resolve('../react-native.config.js')];
  const newConfig = require('../react-native.config.js');
  
  if (!newConfig.dependency?.platforms?.android?.codegenConfig) {
    throw new Error('New Architecture should have codegen config');
  }
  
  delete process.env.RCT_NEW_ARCH_ENABLED;
  
  return 'Architecture detection works for both Old and New Architecture';
});

// Test 4: Validate build configuration files exist
runTest('Build Configuration Files', () => {
  const configFiles = [
    'android/build.gradle',
    'android/CMakeLists.txt',
    'react-native.config.js',
    'package.json'
  ];
  
  for (const file of configFiles) {
    if (!fs.existsSync(file)) {
      throw new Error(`Build configuration file missing: ${file}`);
    }
  }
  
  return `All ${configFiles.length} build configuration files exist`;
});

// Test 5: Validate Gradle functions exist
runTest('Gradle Functions', () => {
  const buildGradlePath = path.join(__dirname, '../android/build.gradle');
  const buildContent = fs.readFileSync(buildGradlePath, 'utf8');
  
  const requiredFunctions = [
    'isNewArchitectureEnabled',
    'shouldRunCodegen',
    'validateBuildEnvironment',
    'getBuildDiagnostics'
  ];
  
  const missingFunctions = [];
  for (const func of requiredFunctions) {
    if (!buildContent.includes(`def ${func}(`)) {
      missingFunctions.push(func);
    }
  }
  
  if (missingFunctions.length > 0) {
    throw new Error(`Missing Gradle functions: ${missingFunctions.join(', ')}`);
  }
  
  return `All ${requiredFunctions.length} required Gradle functions exist`;
});

// Test 6: Validate CMake configuration
runTest('CMake Configuration', () => {
  const cmakeListsPath = path.join(__dirname, '../android/CMakeLists.txt');
  const cmakeContent = fs.readFileSync(cmakeListsPath, 'utf8');
  
  const requiredElements = [
    'CODEGEN_AVAILABLE',
    'NEW_ARCH_ENABLED',
    'add_library(realtimeaudioanalyzer',
    'target_include_directories',
    'target_link_libraries'
  ];
  
  const missingElements = [];
  for (const element of requiredElements) {
    if (!cmakeContent.includes(element)) {
      missingElements.push(element);
    }
  }
  
  if (missingElements.length > 0) {
    throw new Error(`Missing CMake elements: ${missingElements.join(', ')}`);
  }
  
  return `All ${requiredElements.length} required CMake elements exist`;
});

// Test 7: Validate package.json configuration
runTest('Package.json Configuration', () => {
  const packageJsonPath = path.join(__dirname, '../package.json');
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  
  if (!packageJson.codegenConfig) {
    throw new Error('package.json missing codegenConfig');
  }
  
  if (packageJson.codegenConfig.name !== 'RealtimeAudioAnalyzerSpec') {
    throw new Error('Incorrect codegen spec name');
  }
  
  if (!packageJson.peerDependencies || !packageJson.peerDependencies['react-native']) {
    throw new Error('Missing React Native peer dependency');
  }
  
  return 'Package.json configuration is valid';
});

// Test 8: Validate test class instantiation
runTest('Test Class Instantiation', () => {
  const { ComprehensiveBuildSystemTester } = require('./comprehensive-build-system-tests.js');
  const tester = new ComprehensiveBuildSystemTester();
  
  if (!tester.testOldArchitectureConfiguration || !tester.testGradleIntegration) {
    throw new Error('Test class methods not available');
  }
  
  return 'Test classes can be instantiated and have required methods';
});

// Generate summary
console.log('\n' + '='.repeat(50));
console.log('📊 VALIDATION SUMMARY');
console.log('='.repeat(50));
console.log(`Total Tests: ${testsPassed + testsFailed}`);
console.log(`Passed: ${testsPassed}`);
console.log(`Failed: ${testsFailed}`);
console.log(`Success Rate: ${testsPassed + testsFailed > 0 ? (testsPassed / (testsPassed + testsFailed) * 100).toFixed(1) : 0}%`);

if (testsFailed === 0) {
  console.log('\n🎉 ALL VALIDATION TESTS PASSED!');
  console.log('Comprehensive build system tests are ready to run.');
  console.log('\nNext steps:');
  console.log('1. Run individual test suites: node scripts/comprehensive-build-system-tests.js');
  console.log('2. Run integration tests: node scripts/build-system-integration-tests.js');
  console.log('3. Run full test suite: node scripts/run-comprehensive-build-system-tests.js');
} else {
  console.log('\n⚠️  VALIDATION ISSUES DETECTED');
  console.log('Fix the failed tests before running the comprehensive test suite.');
}

console.log('='.repeat(50));

process.exit(testsFailed === 0 ? 0 : 1);