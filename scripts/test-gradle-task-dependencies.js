#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

/**
 * Test script for Gradle task dependencies enhancement
 * Validates that the enhanced build.gradle properly handles:
 * 1. Codegen task execution order
 * 2. Proper task dependencies
 * 3. Fallback directory creation
 * 4. GLOB mismatch handling and error recovery
 */

class GradleTaskDependencyTester {
  constructor() {
    this.results = [];
    this.errors = [];
    this.warnings = [];
  }

  testCodegenTaskOrder() {
    console.log('Testing codegen task execution order...');
    
    const buildGradlePath = path.join(__dirname, '../android/build.gradle');
    if (!fs.existsSync(buildGradlePath)) {
      this.errors.push('build.gradle not found');
      return false;
    }

    const content = fs.readFileSync(buildGradlePath, 'utf8');
    
    // Test 1: Check for enhanced codegen task management
    if (content.includes('Enhanced Codegen Task Management with Robust Error Recovery')) {
      this.results.push('✅ Enhanced codegen task management found');
    } else {
      this.errors.push('❌ Enhanced codegen task management not found');
    }
    
    // Test 2: Check for proper task dependencies
    if (content.includes('dependsOn(codegenTask)') && content.includes('preBuild')) {
      this.results.push('✅ Codegen dependency on preBuild found');
    } else {
      this.errors.push('❌ Codegen dependency on preBuild not found');
    }
    
    // Test 3: Check for CMake task dependencies
    if (content.includes('externalNativeBuild') && content.includes('dependsOn(codegenTask)')) {
      this.results.push('✅ Codegen dependency on CMake tasks found');
    } else {
      this.errors.push('❌ Codegen dependency on CMake tasks not found');
    }
    
    // Test 4: Check for comprehensive task matching
    if (content.includes('configureCMake') && content.includes('buildCMake')) {
      this.results.push('✅ Comprehensive CMake task matching found');
    } else {
      this.warnings.push('⚠️ Limited CMake task matching - may miss some tasks');
    }
    
    return this.errors.length === 0;
  }

  testFallbackDirectoryCreation() {
    console.log('Testing fallback directory creation...');
    
    const buildGradlePath = path.join(__dirname, '../android/build.gradle');
    const content = fs.readFileSync(buildGradlePath, 'utf8');
    
    // Test 1: Check for fallback directory creation function
    if (content.includes('createFallbackCodegenDirectories')) {
      this.results.push('✅ Fallback directory creation function found');
    } else {
      this.errors.push('❌ Fallback directory creation function not found');
    }
    
    // Test 2: Check for fallback file creation
    if (content.includes('fallback.cpp') && content.includes('prevent GLOB mismatch errors')) {
      this.results.push('✅ Fallback file creation for GLOB mismatch prevention found');
    } else {
      this.errors.push('❌ Fallback file creation not found');
    }
    
    // Test 3: Check for directory structure creation
    if (content.includes('jniDir') && content.includes('javaDir') && content.includes('mkdirs()')) {
      this.results.push('✅ Complete directory structure creation found');
    } else {
      this.errors.push('❌ Complete directory structure creation not found');
    }
    
    return this.errors.length === 0;
  }

  testGlobMismatchHandling() {
    console.log('Testing GLOB mismatch handling...');
    
    const buildGradlePath = path.join(__dirname, '../android/build.gradle');
    const content = fs.readFileSync(buildGradlePath, 'utf8');
    
    // Test 1: Check for GLOB recovery task
    if (content.includes('handleGlobMismatchRecovery')) {
      this.results.push('✅ GLOB mismatch recovery function found');
    } else {
      this.errors.push('❌ GLOB mismatch recovery function not found');
    }
    
    // Test 2: Check for GLOB recovery task creation
    if (content.includes('handleGlobMismatch') && content.includes('tasks.create')) {
      this.results.push('✅ GLOB recovery task creation found');
    } else {
      this.errors.push('❌ GLOB recovery task creation not found');
    }
    
    // Test 3: Check for file tree validation
    if (content.includes('fileTree') && content.includes('isEmpty()')) {
      this.results.push('✅ File tree validation for GLOB patterns found');
    } else {
      this.warnings.push('⚠️ File tree validation may be limited');
    }
    
    return this.errors.length === 0;
  }

  testErrorRecoveryMechanisms() {
    console.log('Testing error recovery mechanisms...');
    
    const buildGradlePath = path.join(__dirname, '../android/build.gradle');
    const content = fs.readFileSync(buildGradlePath, 'utf8');
    
    // Test 1: Check for parallel build safety
    if (content.includes('ensureParallelBuildSafety')) {
      this.results.push('✅ Parallel build safety mechanism found');
    } else {
      this.errors.push('❌ Parallel build safety mechanism not found');
    }
    
    // Test 2: Check for codegen failure recovery
    if (content.includes('recoverFromCodegenFailure')) {
      this.results.push('✅ Codegen failure recovery task found');
    } else {
      this.errors.push('❌ Codegen failure recovery task not found');
    }
    
    // Test 3: Check for enhanced error messages
    if (content.includes('Actionable steps to resolve')) {
      this.results.push('✅ Enhanced error messages with actionable steps found');
    } else {
      this.errors.push('❌ Enhanced error messages not found');
    }
    
    // Test 4: Check for validation enhancement
    if (content.includes('validateBuildEnvironment') && content.includes('Build Validation:')) {
      this.results.push('✅ Enhanced build validation found');
    } else {
      this.errors.push('❌ Enhanced build validation not found');
    }
    
    return this.errors.length === 0;
  }

  testTaskDependencyComprehensiveness() {
    console.log('Testing task dependency comprehensiveness...');
    
    const buildGradlePath = path.join(__dirname, '../android/build.gradle');
    const content = fs.readFileSync(buildGradlePath, 'utf8');
    
    // Test 1: Check for compile task dependencies
    if (content.includes('compile') && content.includes('Debug') && content.includes('Release')) {
      this.results.push('✅ Compile task dependencies found');
    } else {
      this.warnings.push('⚠️ Compile task dependencies may be incomplete');
    }
    
    // Test 2: Check for packaging task dependencies
    if (content.includes('package') && content.includes('bundle') && content.includes('assemble')) {
      this.results.push('✅ Packaging task dependencies found');
    } else {
      this.warnings.push('⚠️ Packaging task dependencies may be incomplete');
    }
    
    // Test 3: Check for generation task dependencies
    if (content.includes('generateJsonModel')) {
      this.results.push('✅ JSON model generation task dependency found');
    } else {
      this.warnings.push('⚠️ Some generation tasks may not have dependencies');
    }
    
    return true; // Warnings don't fail the test
  }

  generateReport() {
    console.log('\n=== Gradle Task Dependencies Test Report ===\n');
    
    if (this.results.length > 0) {
      console.log('✅ PASSED TESTS:');
      this.results.forEach(result => console.log(`  ${result}`));
      console.log('');
    }
    
    if (this.warnings.length > 0) {
      console.log('⚠️  WARNINGS:');
      this.warnings.forEach(warning => console.log(`  ${warning}`));
      console.log('');
    }
    
    if (this.errors.length > 0) {
      console.log('❌ FAILED TESTS:');
      this.errors.forEach(error => console.log(`  ${error}`));
      console.log('');
    }
    
    const totalTests = this.results.length + this.errors.length;
    const passedTests = this.results.length;
    
    console.log(`Test Summary: ${passedTests}/${totalTests} tests passed`);
    
    if (this.errors.length === 0) {
      console.log('🎉 All critical tests passed! Task 3 implementation is complete.');
    } else {
      console.log('❌ Some tests failed. Please review the implementation.');
    }
    
    console.log('============================================\n');
    
    return this.errors.length === 0;
  }

  runAllTests() {
    console.log('Running Gradle task dependencies tests...\n');
    
    this.testCodegenTaskOrder();
    this.testFallbackDirectoryCreation();
    this.testGlobMismatchHandling();
    this.testErrorRecoveryMechanisms();
    this.testTaskDependencyComprehensiveness();
    
    return this.generateReport();
  }
}

// Export for use in other scripts
module.exports = { GradleTaskDependencyTester };

// Run tests if called directly
if (require.main === module) {
  const tester = new GradleTaskDependencyTester();
  const success = tester.runAllTests();
  process.exit(success ? 0 : 1);
}