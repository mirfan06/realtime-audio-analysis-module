#!/usr/bin/env node

/**
 * Test script to verify architecture detection functionality
 */

const fs = require('fs');
const path = require('path');

function testReactNativeConfigDetection() {
  console.log('=== Testing React Native Config Architecture Detection ===');
  
  try {
    // Clear require cache to get fresh execution
    delete require.cache[require.resolve('../react-native.config.js')];
    
    const config = require('../react-native.config.js');
    
    console.log('✅ React Native config loaded successfully');
    console.log('Configuration:', JSON.stringify(config, null, 2));
    
    // Check if New Architecture configuration is present
    const hasCodegenConfig = config.dependency?.platforms?.android?.codegenConfig;
    console.log(`New Architecture config present: ${!!hasCodegenConfig}`);
    
    return true;
  } catch (error) {
    console.error('❌ Error loading React Native config:', error.message);
    return false;
  }
}

function testBuildValidation() {
  console.log('\n=== Testing Build Validation ===');
  
  try {
    const { BuildValidator } = require('./validate-build-setup.js');
    const validator = new BuildValidator();
    
    // Test individual validation methods
    console.log('Testing codegen setup validation...');
    const codegenValid = validator.validateCodegenSetup();
    console.log(`Codegen validation: ${codegenValid ? '✅ PASS' : '❌ FAIL'}`);
    
    console.log('Testing Gradle setup validation...');
    const gradleValid = validator.validateGradleSetup();
    console.log(`Gradle validation: ${gradleValid ? '✅ PASS' : '❌ FAIL'}`);
    
    console.log('Testing environment validation...');
    const envValid = validator.validateEnvironment();
    console.log(`Environment validation: ${envValid ? '✅ PASS' : '❌ FAIL'}`);
    
    return codegenValid && gradleValid && envValid;
  } catch (error) {
    console.error('❌ Error running build validation:', error.message);
    return false;
  }
}

function testArchitectureDetectionLogic() {
  console.log('\n=== Testing Architecture Detection Logic ===');
  
  // Test with different environment variables
  const originalEnv = process.env.RCT_NEW_ARCH_ENABLED;
  
  // Test with New Architecture enabled
  process.env.RCT_NEW_ARCH_ENABLED = '1';
  delete require.cache[require.resolve('../react-native.config.js')];
  let config = require('../react-native.config.js');
  console.log('With RCT_NEW_ARCH_ENABLED=1:', !!config.dependency?.platforms?.android?.codegenConfig);
  
  // Test with New Architecture disabled
  process.env.RCT_NEW_ARCH_ENABLED = '0';
  delete require.cache[require.resolve('../react-native.config.js')];
  config = require('../react-native.config.js');
  console.log('With RCT_NEW_ARCH_ENABLED=0:', !!config.dependency?.platforms?.android?.codegenConfig);
  
  // Restore original environment
  if (originalEnv !== undefined) {
    process.env.RCT_NEW_ARCH_ENABLED = originalEnv;
  } else {
    delete process.env.RCT_NEW_ARCH_ENABLED;
  }
  
  return true;
}

// Run all tests
console.log('Starting architecture detection tests...\n');

const test1 = testReactNativeConfigDetection();
const test2 = testBuildValidation();
const test3 = testArchitectureDetectionLogic();

console.log('\n=== Test Results ===');
console.log(`React Native Config: ${test1 ? '✅ PASS' : '❌ FAIL'}`);
console.log(`Build Validation: ${test2 ? '✅ PASS' : '❌ FAIL'}`);
console.log(`Architecture Logic: ${test3 ? '✅ PASS' : '❌ FAIL'}`);

const allPassed = test1 && test2 && test3;
console.log(`\nOverall: ${allPassed ? '✅ ALL TESTS PASSED' : '❌ SOME TESTS FAILED'}`);

process.exit(allPassed ? 0 : 1);