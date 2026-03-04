#!/usr/bin/env node

/**
 * Build System Integration Tests
 * 
 * This script implements comprehensive integration tests for Gradle, CMake, and autolinking
 * components to ensure they work together correctly across different scenarios.
 * 
 * Task 10: Add comprehensive build system testing - Integration tests
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

class BuildSystemIntegrationTester {
  constructor() {
    this.testResults = [];
    this.integrationResults = {};
    this.errors = [];
    this.warnings = [];
  }

  log(message) {
    console.log(`[Integration Tests] ${message}`);
  }

  warn(message) {
    console.warn(`[Integration Tests] WARNING: ${message}`);
    this.warnings.push(message);
  }

  error(message) {
    console.error(`[Integration Tests] ERROR: ${message}`);
    this.errors.push(message);
  }

  runIntegrationTest(testName, testFunction) {
    this.log(`Running integration test: ${testName}`);
    const startTime = Date.now();
    
    try {
      const result = testFunction();
      const duration = Date.now() - startTime;
      
      this.testResults.push({
        name: testName,
        status: 'PASS',
        duration,
        result
      });
      
      this.log(`✅ PASS: ${testName} (${duration}ms)`);
      return true;
    } catch (error) {
      const duration = Date.now() - startTime;
      
      this.testResults.push({
        name: testName,
        status: 'FAIL',
        duration,
        error: error.message
      });
      
      this.error(`❌ FAIL: ${testName} - ${error.message} (${duration}ms)`);
      return false;
    }
  }

  // Integration Test 1: Gradle + CMake Integration
  testGradleCMakeIntegration() {
    this.log('=== Testing Gradle + CMake Integration ===');
    
    const buildGradlePath = path.join(__dirname, '../android/build.gradle');
    const cmakeListsPath = path.join(__dirname, '../android/CMakeLists.txt');
    
    if (!fs.existsSync(buildGradlePath)) {
      throw new Error('android/build.gradle not found');
    }
    
    if (!fs.existsSync(cmakeListsPath)) {
      throw new Error('android/CMakeLists.txt not found');
    }
    
    const buildGradleContent = fs.readFileSync(buildGradlePath, 'utf8');
    const cmakeContent = fs.readFileSync(cmakeListsPath, 'utf8');
    
    // Test 1.1: CMake arguments passed from Gradle
    if (!buildGradleContent.includes('NEW_ARCH_ENABLED')) {
      throw new Error('Gradle does not pass NEW_ARCH_ENABLED to CMake');
    }
    
    if (!cmakeContent.includes('NEW_ARCH_ENABLED')) {
      throw new Error('CMake does not receive NEW_ARCH_ENABLED argument');
    }
    
    // Test 1.2: Codegen directory coordination
    if (!buildGradleContent.includes('generateCodegenArtifactsFromSchema')) {
      throw new Error('Gradle lacks codegen task coordination');
    }
    
    if (!cmakeContent.includes('CODEGEN_JNI_DIR')) {
      throw new Error('CMake does not reference codegen directory');
    }
    
    // Test 1.3: Build order dependencies
    if (!buildGradleContent.includes('externalNativeBuild')) {
      throw new Error('Gradle lacks CMake build integration');
    }
    
    if (!buildGradleContent.includes('dependsOn')) {
      throw new Error('Gradle lacks proper task dependencies');
    }
    
    // Test 1.4: Environment variable propagation
    const envVarPatterns = [
      'ANDROID_NDK_VERSION',
      'CMAKE_BUILD_TYPE',
      'REACT_NATIVE_VERSION'
    ];
    
    let envVarsPropagated = 0;
    for (const pattern of envVarPatterns) {
      if (buildGradleContent.includes(pattern)) {
        envVarsPropagated++;
      }
    }
    
    if (envVarsPropagated === 0) {
      this.warn('No environment variables appear to be propagated from Gradle to CMake');
    }
    
    this.integrationResults.gradleCMake = {
      cmakeArgumentsPassed: true,
      codegenCoordination: true,
      buildOrderDependencies: true,
      environmentVariables: envVarsPropagated
    };
    
    return 'Gradle + CMake integration validated successfully';
  }

  // Integration Test 2: Gradle + Autolinking Integration
  testGradleAutolinkingIntegration() {
    this.log('=== Testing Gradle + Autolinking Integration ===');
    
    const buildGradlePath = path.join(__dirname, '../android/build.gradle');
    const configPath = path.join(__dirname, '../react-native.config.js');
    
    if (!fs.existsSync(configPath)) {
      throw new Error('react-native.config.js not found');
    }
    
    const buildGradleContent = fs.readFileSync(buildGradlePath, 'utf8');
    
    // Test 2.1: React plugin integration
    if (!buildGradleContent.includes('com.facebook.react')) {
      throw new Error('Gradle lacks React plugin for autolinking');
    }
    
    // Test 2.2: Architecture detection coordination
    if (!buildGradleContent.includes('isNewArchitectureEnabled')) {
      throw new Error('Gradle lacks architecture detection for autolinking coordination');
    }
    
    // Test 2.3: Autolinking configuration validation
    const architectures = ['0', '1'];
    
    for (const arch of architectures) {
      process.env.RCT_NEW_ARCH_ENABLED = arch;
      delete require.cache[require.resolve('../react-native.config.js')];
      
      const config = require('../react-native.config.js');
      const archName = arch === '0' ? 'Old Architecture' : 'New Architecture';
      
      if (!config.dependency?.platforms?.android) {
        throw new Error(`${archName}: Autolinking Android configuration missing`);
      }
      
      const androidConfig = config.dependency.platforms.android;
      
      if (!androidConfig.packageImportPath) {
        throw new Error(`${archName}: Package import path missing`);
      }
      
      if (!androidConfig.packageInstance) {
        throw new Error(`${archName}: Package instance missing`);
      }
      
      // Architecture-specific validation
      if (arch === '1') {
        if (!androidConfig.codegenConfig) {
          throw new Error(`${archName}: Codegen configuration missing`);
        }
      } else {
        if (androidConfig.codegenConfig) {
          throw new Error(`${archName}: Codegen configuration should not be present`);
        }
      }
    }
    
    delete process.env.RCT_NEW_ARCH_ENABLED;
    
    // Test 2.4: Build system coordination
    if (!buildGradleContent.includes('react-native.config.js')) {
      this.warn('Gradle may not explicitly reference autolinking configuration');
    }
    
    this.integrationResults.gradleAutolinking = {
      reactPluginIntegration: true,
      architectureDetection: true,
      configurationValidation: true,
      buildSystemCoordination: buildGradleContent.includes('react-native.config.js')
    };
    
    return 'Gradle + Autolinking integration validated successfully';
  }

  // Integration Test 3: CMake + Autolinking Integration
  testCMakeAutolinkingIntegration() {
    this.log('=== Testing CMake + Autolinking Integration ===');
    
    const cmakeListsPath = path.join(__dirname, '../android/CMakeLists.txt');
    const configPath = path.join(__dirname, '../react-native.config.js');
    
    if (!fs.existsSync(cmakeListsPath)) {
      throw new Error('android/CMakeLists.txt not found');
    }
    
    const cmakeContent = fs.readFileSync(cmakeListsPath, 'utf8');
    
    // Test 3.1: Library target naming consistency
    if (!cmakeContent.includes('add_library(realtimeaudioanalyzer')) {
      throw new Error('CMake library target name inconsistent with autolinking expectations');
    }
    
    // Test 3.2: Conditional codegen integration
    if (!cmakeContent.includes('if(CODEGEN_AVAILABLE AND NEW_ARCH_ENABLED)')) {
      throw new Error('CMake lacks conditional codegen integration for autolinking');
    }
    
    // Test 3.3: Source file organization
    const sourcePatterns = [
      'audio-analysis-jni.cpp',
      'kiss_fft.c',
      'kiss_fftr.c'
    ];
    
    let sourceFilesFound = 0;
    for (const pattern of sourcePatterns) {
      if (cmakeContent.includes(pattern)) {
        sourceFilesFound++;
      }
    }
    
    if (sourceFilesFound !== sourcePatterns.length) {
      throw new Error(`CMake missing expected source files: found ${sourceFilesFound}/${sourcePatterns.length}`);
    }
    
    // Test 3.4: Include directory coordination
    if (!cmakeContent.includes('target_include_directories')) {
      throw new Error('CMake lacks include directory configuration for autolinking');
    }
    
    // Test 3.5: Linking configuration
    if (!cmakeContent.includes('target_link_libraries')) {
      throw new Error('CMake lacks library linking configuration');
    }
    
    // Test 3.6: Autolinking configuration consistency
    process.env.RCT_NEW_ARCH_ENABLED = '1';
    delete require.cache[require.resolve('../react-native.config.js')];
    const config = require('../react-native.config.js');
    
    const codegenConfig = config.dependency?.platforms?.android?.codegenConfig;
    if (codegenConfig && codegenConfig.name) {
      const expectedLibName = `react_codegen_${codegenConfig.name}`;
      if (!cmakeContent.includes(expectedLibName)) {
        this.warn(`CMake may not reference expected codegen library: ${expectedLibName}`);
      }
    }
    
    delete process.env.RCT_NEW_ARCH_ENABLED;
    
    this.integrationResults.cmakeAutolinking = {
      libraryTargetNaming: true,
      conditionalCodegenIntegration: true,
      sourceFileOrganization: sourceFilesFound === sourcePatterns.length,
      includeDirectoryCoordination: true,
      linkingConfiguration: true
    };
    
    return 'CMake + Autolinking integration validated successfully';
  }

  // Integration Test 4: Full Build Pipeline Integration
  testFullBuildPipelineIntegration() {
    this.log('=== Testing Full Build Pipeline Integration ===');
    
    // Test 4.1: Architecture detection propagation
    const architectures = ['0', '1'];
    const pipelineResults = {};
    
    for (const arch of architectures) {
      const archName = arch === '0' ? 'Old Architecture' : 'New Architecture';
      process.env.RCT_NEW_ARCH_ENABLED = arch;
      
      // Step 1: Autolinking configuration
      delete require.cache[require.resolve('../react-native.config.js')];
      const config = require('../react-native.config.js');
      
      const hasCodegenConfig = !!config.dependency?.platforms?.android?.codegenConfig;
      
      // Step 2: Gradle configuration
      const buildGradlePath = path.join(__dirname, '../android/build.gradle');
      const buildContent = fs.readFileSync(buildGradlePath, 'utf8');
      
      const hasGradleArchDetection = buildContent.includes('isNewArchitectureEnabled');
      const hasCodegenTaskHandling = buildContent.includes('generateCodegenArtifactsFromSchema');
      
      // Step 3: CMake configuration
      const cmakeListsPath = path.join(__dirname, '../android/CMakeLists.txt');
      const cmakeContent = fs.readFileSync(cmakeListsPath, 'utf8');
      
      const hasCMakeArchSupport = cmakeContent.includes('NEW_ARCH_ENABLED');
      const hasConditionalCodegen = cmakeContent.includes('CODEGEN_AVAILABLE');
      
      // Validate pipeline consistency
      if (arch === '1') {
        if (!hasCodegenConfig) {
          throw new Error(`${archName}: Autolinking should have codegen config`);
        }
        if (!hasGradleArchDetection) {
          throw new Error(`${archName}: Gradle should detect New Architecture`);
        }
        if (!hasCMakeArchSupport) {
          throw new Error(`${archName}: CMake should support New Architecture`);
        }
      } else {
        if (hasCodegenConfig) {
          throw new Error(`${archName}: Autolinking should not have codegen config`);
        }
      }
      
      pipelineResults[archName] = {
        autolinkingCodegenConfig: hasCodegenConfig,
        gradleArchDetection: hasGradleArchDetection,
        gradleCodegenHandling: hasCodegenTaskHandling,
        cmakeArchSupport: hasCMakeArchSupport,
        cmakeConditionalCodegen: hasConditionalCodegen,
        pipelineConsistent: true
      };
    }
    
    delete process.env.RCT_NEW_ARCH_ENABLED;
    
    // Test 4.2: Error handling propagation
    const { BuildValidator } = require('./validate-build-setup.js');
    const validator = new BuildValidator();
    
    // Run validation to test error handling integration
    validator.validateCodegenSetup();
    validator.validateGradleSetup();
    validator.validateCMakeSetup();
    validator.validateReactNativeConfig();
    
    const validationResults = validator.getValidationResults();
    
    if (validationResults.errors.length > 0 && validationResults.suggestions.length === 0) {
      throw new Error('Build pipeline lacks actionable error resolution guidance');
    }
    
    this.integrationResults.fullBuildPipeline = {
      architecturePropagation: pipelineResults,
      errorHandlingIntegration: validationResults.errors.length === 0 || validationResults.suggestions.length > 0,
      validationResults: {
        errors: validationResults.errors.length,
        warnings: validationResults.warnings.length,
        suggestions: validationResults.suggestions.length
      }
    };
    
    return `Full build pipeline integration validated for ${Object.keys(pipelineResults).length} architectures`;
  }

  // Integration Test 5: Cross-Platform Consistency
  testCrossPlatformConsistency() {
    this.log('=== Testing Cross-Platform Consistency ===');
    
    // Test 5.1: Configuration file consistency
    const androidBuildPath = path.join(__dirname, '../android/build.gradle');
    const iosPodspecPath = path.join(__dirname, '../RealtimeAudioAnalyzer.podspec');
    const packageJsonPath = path.join(__dirname, '../package.json');
    
    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
    
    // Check version consistency
    const packageVersion = packageJson.version;
    
    if (fs.existsSync(iosPodspecPath)) {
      const podspecContent = fs.readFileSync(iosPodspecPath, 'utf8');
      const versionMatch = podspecContent.match(/s\.version\s*=\s*["']([^"']+)["']/);
      
      if (versionMatch && versionMatch[1] !== packageVersion) {
        throw new Error(`Version mismatch: package.json(${packageVersion}) vs podspec(${versionMatch[1]})`);
      }
    }
    
    // Test 5.2: Native module naming consistency
    const androidBuildContent = fs.readFileSync(androidBuildPath, 'utf8');
    const configPath = path.join(__dirname, '../react-native.config.js');
    
    delete require.cache[require.resolve('../react-native.config.js')];
    const config = require('../react-native.config.js');
    
    const packageImportPath = config.dependency?.platforms?.android?.packageImportPath;
    if (packageImportPath && !packageImportPath.includes('RealtimeAudioAnalyzerPackage')) {
      throw new Error('Inconsistent package naming in autolinking configuration');
    }
    
    // Test 5.3: Architecture support consistency
    const cmakeListsPath = path.join(__dirname, '../android/CMakeLists.txt');
    const cmakeContent = fs.readFileSync(cmakeListsPath, 'utf8');
    
    const androidSupportsNewArch = androidBuildContent.includes('NEW_ARCH_ENABLED') && 
                                  cmakeContent.includes('NEW_ARCH_ENABLED');
    
    // Check iOS New Architecture support if iOS files exist
    let iosSupportsNewArch = false;
    const iosMainPath = path.join(__dirname, '../ios/RealtimeAudioAnalyzer.swift');
    if (fs.existsSync(iosMainPath)) {
      const iosContent = fs.readFileSync(iosMainPath, 'utf8');
      iosSupportsNewArch = iosContent.includes('TurboModule') || iosContent.includes('RCTTurboModule');
    }
    
    // Both platforms should have consistent New Architecture support
    if (androidSupportsNewArch !== iosSupportsNewArch) {
      this.warn(`New Architecture support inconsistency: Android(${androidSupportsNewArch}) vs iOS(${iosSupportsNewArch})`);
    }
    
    this.integrationResults.crossPlatformConsistency = {
      versionConsistency: true,
      namingConsistency: true,
      architectureSupportConsistency: androidSupportsNewArch === iosSupportsNewArch,
      androidNewArchSupport: androidSupportsNewArch,
      iosNewArchSupport: iosSupportsNewArch
    };
    
    return 'Cross-platform consistency validated successfully';
  }

  // Integration Test 6: Build Performance Integration
  testBuildPerformanceIntegration() {
    this.log('=== Testing Build Performance Integration ===');
    
    const iterations = 10;
    const performanceMetrics = {
      configurationTime: [],
      validationTime: [],
      architectureDetectionTime: []
    };
    
    // Test 6.1: Configuration performance
    for (let i = 0; i < iterations; i++) {
      const arch = i % 2 === 0 ? '0' : '1';
      process.env.RCT_NEW_ARCH_ENABLED = arch;
      
      delete require.cache[require.resolve('../react-native.config.js')];
      
      const startTime = process.hrtime.bigint();
      require('../react-native.config.js');
      const endTime = process.hrtime.bigint();
      
      const duration = Number(endTime - startTime) / 1000000; // Convert to milliseconds
      performanceMetrics.configurationTime.push(duration);
    }
    
    // Test 6.2: Validation performance
    const { BuildValidator } = require('./validate-build-setup.js');
    
    for (let i = 0; i < 5; i++) {
      const validator = new BuildValidator();
      
      const startTime = process.hrtime.bigint();
      validator.validateCodegenSetup();
      validator.validateGradleSetup();
      validator.validateCMakeSetup();
      const endTime = process.hrtime.bigint();
      
      const duration = Number(endTime - startTime) / 1000000; // Convert to milliseconds
      performanceMetrics.validationTime.push(duration);
    }
    
    delete process.env.RCT_NEW_ARCH_ENABLED;
    
    // Calculate averages
    const avgConfigTime = performanceMetrics.configurationTime.reduce((a, b) => a + b, 0) / performanceMetrics.configurationTime.length;
    const avgValidationTime = performanceMetrics.validationTime.reduce((a, b) => a + b, 0) / performanceMetrics.validationTime.length;
    
    // Performance thresholds
    if (avgConfigTime > 100) { // 100ms threshold
      this.warn(`Configuration performance may be slow: ${avgConfigTime.toFixed(2)}ms average`);
    }
    
    if (avgValidationTime > 5000) { // 5 second threshold
      this.warn(`Validation performance may be slow: ${avgValidationTime.toFixed(2)}ms average`);
    }
    
    this.integrationResults.buildPerformance = {
      averageConfigurationTime: avgConfigTime,
      averageValidationTime: avgValidationTime,
      configurationSamples: performanceMetrics.configurationTime.length,
      validationSamples: performanceMetrics.validationTime.length,
      performanceAcceptable: avgConfigTime <= 100 && avgValidationTime <= 5000
    };
    
    return `Build performance integration validated: config=${avgConfigTime.toFixed(2)}ms, validation=${avgValidationTime.toFixed(2)}ms`;
  }

  // Generate comprehensive integration test report
  generateIntegrationReport() {
    this.log('=== Generating Integration Test Report ===');
    
    const report = {
      timestamp: new Date().toISOString(),
      summary: {
        totalTests: this.testResults.length,
        passedTests: this.testResults.filter(t => t.status === 'PASS').length,
        failedTests: this.testResults.filter(t => t.status === 'FAIL').length,
        totalErrors: this.errors.length,
        totalWarnings: this.warnings.length,
        overallStatus: this.errors.length === 0 && this.testResults.filter(t => t.status === 'FAIL').length === 0 ? 'PASS' : 'FAIL'
      },
      integrationResults: this.integrationResults,
      testResults: this.testResults,
      errors: this.errors,
      warnings: this.warnings,
      requirements: {
        '3.4': {
          description: 'Integration testing for build system components',
          status: this.testResults.filter(t => t.status === 'PASS').length >= 5 ? 'PASS' : 'FAIL'
        }
      }
    };
    
    // Write report to file
    const reportPath = path.join(__dirname, '../build/build-system-integration-test-report.json');
    const reportDir = path.dirname(reportPath);
    
    if (!fs.existsSync(reportDir)) {
      fs.mkdirSync(reportDir, { recursive: true });
    }
    
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    
    // Log summary
    console.log('\n=== Build System Integration Test Summary ===');
    console.log(`Total Tests: ${report.summary.totalTests}`);
    console.log(`Passed: ${report.summary.passedTests}`);
    console.log(`Failed: ${report.summary.failedTests}`);
    console.log(`Errors: ${report.summary.totalErrors}`);
    console.log(`Warnings: ${report.summary.totalWarnings}`);
    console.log(`Overall Status: ${report.summary.overallStatus}`);
    
    console.log('\nIntegration Test Results:');
    this.testResults.forEach(test => {
      const status = test.status === 'PASS' ? '✅' : '❌';
      console.log(`  ${status} ${test.name} (${test.duration}ms)`);
    });
    
    console.log('\nRequirement Status:');
    Object.entries(report.requirements).forEach(([req, info]) => {
      console.log(`  ${req}: ${info.status} - ${info.description}`);
    });
    
    if (this.errors.length > 0) {
      console.log('\nErrors:');
      this.errors.forEach((error, index) => {
        console.log(`  ${index + 1}. ${error}`);
      });
    }
    
    if (this.warnings.length > 0) {
      console.log('\nWarnings:');
      this.warnings.forEach((warning, index) => {
        console.log(`  ${index + 1}. ${warning}`);
      });
    }
    
    console.log(`\nDetailed report written to: ${reportPath}`);
    console.log('==============================================');
    
    return report.summary.overallStatus === 'PASS';
  }

  // Run all integration tests
  async run() {
    this.log('Starting build system integration testing...');
    
    try {
      // Run all integration tests
      this.runIntegrationTest('Gradle + CMake Integration', () => this.testGradleCMakeIntegration());
      this.runIntegrationTest('Gradle + Autolinking Integration', () => this.testGradleAutolinkingIntegration());
      this.runIntegrationTest('CMake + Autolinking Integration', () => this.testCMakeAutolinkingIntegration());
      this.runIntegrationTest('Full Build Pipeline Integration', () => this.testFullBuildPipelineIntegration());
      this.runIntegrationTest('Cross-Platform Consistency', () => this.testCrossPlatformConsistency());
      this.runIntegrationTest('Build Performance Integration', () => this.testBuildPerformanceIntegration());
      
      // Generate and return comprehensive report
      return this.generateIntegrationReport();
      
    } catch (error) {
      this.error(`Integration testing failed: ${error.message}`);
      return false;
    }
  }
}

// Run integration tests if called directly
if (require.main === module) {
  const tester = new BuildSystemIntegrationTester();
  tester.run().then(success => {
    process.exit(success ? 0 : 1);
  }).catch(error => {
    console.error('Integration testing failed:', error);
    process.exit(1);
  });
}

module.exports = { BuildSystemIntegrationTester };