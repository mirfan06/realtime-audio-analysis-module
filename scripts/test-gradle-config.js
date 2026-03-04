#!/usr/bin/env node

/**
 * Test script to verify Gradle configuration syntax and functions
 */

const fs = require('fs');
const path = require('path');

function testGradleSyntax() {
  console.log('=== Testing Gradle Configuration Syntax ===');
  
  const buildGradlePath = path.join(__dirname, '../android/build.gradle');
  
  if (!fs.existsSync(buildGradlePath)) {
    console.error('❌ build.gradle not found');
    return false;
  }
  
  try {
    const content = fs.readFileSync(buildGradlePath, 'utf8');
    
    // Check for required functions
    const requiredFunctions = [
      'isNewArchitectureEnabled',
      'shouldRunCodegen',
      'validateBuildEnvironment',
      'getBuildDiagnostics',
      'getReactNativeVersion'
    ];
    
    let allFunctionsFound = true;
    
    requiredFunctions.forEach(func => {
      if (content.includes(`def ${func}(`)) {
        console.log(`✅ Function found: ${func}`);
      } else {
        console.error(`❌ Function missing: ${func}`);
        allFunctionsFound = false;
      }
    });
    
    // Check for architecture-specific configuration
    if (content.includes('NEW_ARCH_ENABLED')) {
      console.log('✅ New Architecture CMake arguments found');
    } else {
      console.error('❌ New Architecture CMake arguments missing');
      allFunctionsFound = false;
    }
    
    // Check for build validation
    if (content.includes('validateBuildEnvironment()')) {
      console.log('✅ Build validation call found');
    } else {
      console.error('❌ Build validation call missing');
      allFunctionsFound = false;
    }
    
    // Check for diagnostics logging
    if (content.includes('Build Configuration Diagnostics')) {
      console.log('✅ Diagnostics logging found');
    } else {
      console.error('❌ Diagnostics logging missing');
      allFunctionsFound = false;
    }
    
    return allFunctionsFound;
    
  } catch (error) {
    console.error('❌ Error reading build.gradle:', error.message);
    return false;
  }
}

function testPackageJsonCodegenConfig() {
  console.log('\n=== Testing Package.json Codegen Configuration ===');
  
  const packageJsonPath = path.join(__dirname, '../package.json');
  
  try {
    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
    
    if (!packageJson.codegenConfig) {
      console.error('❌ No codegenConfig found in package.json');
      return false;
    }
    
    const { name, type, jsSrcsDir } = packageJson.codegenConfig;
    
    if (name !== 'RealtimeAudioAnalyzerSpec') {
      console.error(`❌ Incorrect codegen name: ${name}`);
      return false;
    }
    console.log(`✅ Codegen name correct: ${name}`);
    
    if (type !== 'modules') {
      console.error(`❌ Incorrect codegen type: ${type}`);
      return false;
    }
    console.log(`✅ Codegen type correct: ${type}`);
    
    if (jsSrcsDir !== 'src') {
      console.error(`❌ Incorrect jsSrcsDir: ${jsSrcsDir}`);
      return false;
    }
    console.log(`✅ jsSrcsDir correct: ${jsSrcsDir}`);
    
    return true;
    
  } catch (error) {
    console.error('❌ Error reading package.json:', error.message);
    return false;
  }
}

function testTurboModuleSpec() {
  console.log('\n=== Testing TurboModule Specification ===');
  
  const specPath = path.join(__dirname, '../src/NativeRealtimeAudioAnalyzer.ts');
  
  if (!fs.existsSync(specPath)) {
    console.error('❌ TurboModule spec file not found');
    return false;
  }
  
  try {
    const content = fs.readFileSync(specPath, 'utf8');
    
    // Check for TurboModule interface
    if (content.includes('TurboModule')) {
      console.log('✅ TurboModule interface found');
    } else {
      console.error('❌ TurboModule interface missing');
      return false;
    }
    
    // Check for spec export
    if (content.includes('export default')) {
      console.log('✅ Default export found');
    } else {
      console.error('❌ Default export missing');
      return false;
    }
    
    return true;
    
  } catch (error) {
    console.error('❌ Error reading TurboModule spec:', error.message);
    return false;
  }
}

// Run all tests
console.log('Starting Gradle configuration tests...\n');

const test1 = testGradleSyntax();
const test2 = testPackageJsonCodegenConfig();
const test3 = testTurboModuleSpec();

console.log('\n=== Test Results ===');
console.log(`Gradle Configuration: ${test1 ? '✅ PASS' : '❌ FAIL'}`);
console.log(`Package.json Config: ${test2 ? '✅ PASS' : '❌ FAIL'}`);
console.log(`TurboModule Spec: ${test3 ? '✅ PASS' : '❌ FAIL'}`);

const allPassed = test1 && test2 && test3;
console.log(`\nOverall: ${allPassed ? '✅ ALL TESTS PASSED' : '❌ SOME TESTS FAILED'}`);

process.exit(allPassed ? 0 : 1);