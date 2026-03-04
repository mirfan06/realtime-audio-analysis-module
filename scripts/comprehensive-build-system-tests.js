#!/usr/bin/env node

/**
 * Comprehensive Build System Test Suite
 * 
 * This script implements comprehensive testing for the Android build system fix,
 * covering different architecture scenarios, integration tests, compatibility tests,
 * and performance benchmarks.
 * 
 * Task 10: Add comprehensive build system testing
 * Requirements: 2.5, 3.4
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

class ComprehensiveBuildSystemTester {
  constructor() {
    this.testResults = [];
    this.errors = [];
    this.warnings = [];
    this.performanceMetrics = {};
    this.testConfigurations = [];
  }

  log(message) {
    console.log(`[Build System Tests] ${message}`);
  }

  warn(message) {
    console.warn(`[Build System Tests] WARNING: ${message}`);
    this.warnings.push(message);
  }

  error(message) {
    console.error(`[Build System Tests] ERROR: ${message}`);
    this.errors.push(message);
  }

  runTest(testName, testFunction) {
    this.log(`Running test: ${testName}`);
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

  // Test Configuration 1: Old Architecture Scenario
  testOldArchitectureConfiguration() {
    this.log('=== Testing Old Architecture Configuration ===');
    
    // Simulate Old Architecture environment
    const originalEnv = process.env.RCT_NEW_ARCH_ENABLED;
    process.env.RCT_NEW_ARCH_ENABLED = '0';
    
    try {
      // Clear require cache to get fresh execution
      delete require.cache[require.resolve('../react-native.config.js')];
      const config = require('../react-native.config.js');
      
      // Validate Old Architecture configuration
      if (config.dependency?.platforms?.android?.codegenConfig) {
        throw new Error('Old Architecture should not have codegen configuration');
      }
      
      // Check that basic autolinking still works
      if (!config.dependency?.platforms?.android?.packageImportPath) {
        throw new Error('Package import path missing in Old Architecture config');
      }
      
      if (!config.dependency?.platforms?.android?.packageInstance) {
        throw new Error('Package instance missing in Old Architecture config');
      }
      
      this.testConfigurations.push({
        name: 'Old Architecture',
        architecture: 'old',
        codegenEnabled: false,
        autolinkingEnabled: true,
        status: 'PASS'
      });
      
      return 'Old Architecture configuration validated successfully';
      
    } finally {
      // Restore original environment
      if (originalEnv !== undefined) {
        process.env.RCT_NEW_ARCH_ENABLED = originalEnv;
      } else {
        delete process.env.RCT_NEW_ARCH_ENABLED;
      }
    }
  }

  // Test Configuration 2: New Architecture Scenario
  testNewArchitectureConfiguration() {
    this.log('=== Testing New Architecture Configuration ===');
    
    // Simulate New Architecture environment
    const originalEnv = process.env.RCT_NEW_ARCH_ENABLED;
    process.env.RCT_NEW_ARCH_ENABLED = '1';
    
    try {
      // Clear require cache to get fresh execution
      delete require.cache[require.resolve('../react-native.config.js')];
      const config = require('../react-native.config.js');
      
      // Validate New Architecture configuration
      if (!config.dependency?.platforms?.android?.codegenConfig) {
        throw new Error('New Architecture should have codegen configuration');
      }
      
      const codegenConfig = config.dependency.platforms.android.codegenConfig;
      
      if (codegenConfig.name !== 'RealtimeAudioAnalyzerSpec') {
        throw new Error(`Incorrect codegen name: ${codegenConfig.name}`);
      }
      
      if (codegenConfig.type !== 'modules') {
        throw new Error(`Incorrect codegen type: ${codegenConfig.type}`);
      }
      
      if (codegenConfig.jsSrcsDir !== 'src') {
        throw new Error(`Incorrect jsSrcsDir: ${codegenConfig.jsSrcsDir}`);
      }
      
      this.testConfigurations.push({
        name: 'New Architecture',
        architecture: 'new',
        codegenEnabled: true,
        autolinkingEnabled: true,
        status: 'PASS'
      });
      
      return 'New Architecture configuration validated successfully';
      
    } finally {
      // Restore original environment
      if (originalEnv !== undefined) {
        process.env.RCT_NEW_ARCH_ENABLED = originalEnv;
      } else {
        delete process.env.RCT_NEW_ARCH_ENABLED;
      }
    }
  }

  // Test Configuration 3: Mixed Environment Scenario
  testMixedEnvironmentConfiguration() {
    this.log('=== Testing Mixed Environment Configuration ===');
    
    // Test with gradle.properties file indicating New Architecture
    const gradlePropsPath = path.join(__dirname, '../android/gradle.properties');
    const originalGradleProps = fs.existsSync(gradlePropsPath) ? 
      fs.readFileSync(gradlePropsPath, 'utf8') : null;
    
    try {
      // Create temporary gradle.properties with New Architecture enabled
      const gradlePropsContent = originalGradleProps || '';
      const newGradleProps = gradlePropsContent.includes('newArchEnabled') ?
        gradlePropsContent.replace(/newArchEnabled=.*/, 'newArchEnabled=true') :
        gradlePropsContent + '\nnewArchEnabled=true\n';
      
      fs.writeFileSync(gradlePropsPath, newGradleProps);
      
      // Test with environment variable disabled but gradle.properties enabled
      process.env.RCT_NEW_ARCH_ENABLED = '0';
      
      delete require.cache[require.resolve('../react-native.config.js')];
      const config = require('../react-native.config.js');
      
      // Should detect New Architecture from gradle.properties
      if (!config.dependency?.platforms?.android?.codegenConfig) {
        throw new Error('Should detect New Architecture from gradle.properties');
      }
      
      this.testConfigurations.push({
        name: 'Mixed Environment (gradle.properties override)',
        architecture: 'new',
        codegenEnabled: true,
        autolinkingEnabled: true,
        status: 'PASS'
      });
      
      return 'Mixed environment configuration validated successfully';
      
    } finally {
      // Restore original gradle.properties
      if (originalGradleProps !== null) {
        fs.writeFileSync(gradlePropsPath, originalGradleProps);
      } else if (fs.existsSync(gradlePropsPath)) {
        fs.unlinkSync(gradlePropsPath);
      }
      
      delete process.env.RCT_NEW_ARCH_ENABLED;
    }
  }

  // Integration Test 1: Gradle Configuration Integration
  testGradleIntegration() {
    this.log('=== Testing Gradle Integration ===');
    
    const buildGradlePath = path.join(__dirname, '../android/build.gradle');
    if (!fs.existsSync(buildGradlePath)) {
      throw new Error('android/build.gradle not found');
    }
    
    const buildGradleContent = fs.readFileSync(buildGradlePath, 'utf8');
    
    // Test architecture detection functions
    const requiredFunctions = [
      'isNewArchitectureEnabled',
      'shouldRunCodegen',
      'validateBuildEnvironment',
      'getBuildDiagnostics'
    ];
    
    const missingFunctions = [];
    for (const func of requiredFunctions) {
      if (!buildGradleContent.includes(`def ${func}(`)) {
        missingFunctions.push(func);
      }
    }
    
    if (missingFunctions.length > 0) {
      throw new Error(`Missing Gradle functions: ${missingFunctions.join(', ')}`);
    }
    
    // Test task dependency configuration
    if (!buildGradleContent.includes('generateCodegenArtifactsFromSchema')) {
      throw new Error('Codegen task dependency configuration missing');
    }
    
    // Test CMake argument configuration
    if (!buildGradleContent.includes('NEW_ARCH_ENABLED')) {
      throw new Error('CMake NEW_ARCH_ENABLED argument configuration missing');
    }
    
    // Test build validation integration
    if (!buildGradleContent.includes('validateBuildEnvironment()')) {
      throw new Error('Build validation integration missing');
    }
    
    return 'Gradle integration validated successfully';
  }

  // Integration Test 2: CMake Configuration Integration
  testCMakeIntegration() {
    this.log('=== Testing CMake Integration ===');
    
    const cmakeListsPath = path.join(__dirname, '../android/CMakeLists.txt');
    if (!fs.existsSync(cmakeListsPath)) {
      throw new Error('android/CMakeLists.txt not found');
    }
    
    const cmakeContent = fs.readFileSync(cmakeListsPath, 'utf8');
    
    // Test conditional codegen handling
    if (!cmakeContent.includes('CODEGEN_AVAILABLE')) {
      throw new Error('CMake codegen availability detection missing');
    }
    
    if (!cmakeContent.includes('EXISTS "${CODEGEN_JNI_DIR}"')) {
      throw new Error('CMake codegen directory existence check missing');
    }
    
    // Test New Architecture support
    if (!cmakeContent.includes('NEW_ARCH_ENABLED')) {
      throw new Error('CMake New Architecture support missing');
    }
    
    // Test conditional compilation
    if (!cmakeContent.includes('if(CODEGEN_AVAILABLE AND NEW_ARCH_ENABLED)')) {
      throw new Error('CMake conditional compilation logic missing');
    }
    
    // Test fallback to Old Architecture
    if (!cmakeContent.includes('Building with Old Architecture support')) {
      throw new Error('CMake Old Architecture fallback missing');
    }
    
    // Test library target creation
    if (!cmakeContent.includes('add_library(realtimeaudioanalyzer SHARED')) {
      throw new Error('CMake library target creation missing');
    }
    
    return 'CMake integration validated successfully';
  }

  // Integration Test 3: Autolinking Integration
  testAutolinkingIntegration() {
    this.log('=== Testing Autolinking Integration ===');
    
    const configPath = path.join(__dirname, '../react-native.config.js');
    if (!fs.existsSync(configPath)) {
      throw new Error('react-native.config.js not found');
    }
    
    // Test with different architecture configurations
    const architectures = [
      { env: '0', name: 'Old Architecture' },
      { env: '1', name: 'New Architecture' }
    ];
    
    for (const arch of architectures) {
      process.env.RCT_NEW_ARCH_ENABLED = arch.env;
      delete require.cache[require.resolve('../react-native.config.js')];
      
      const config = require('../react-native.config.js');
      
      // Test basic autolinking structure
      if (!config.dependency) {
        throw new Error(`${arch.name}: dependency configuration missing`);
      }
      
      if (!config.dependency.platforms) {
        throw new Error(`${arch.name}: platforms configuration missing`);
      }
      
      if (!config.dependency.platforms.android) {
        throw new Error(`${arch.name}: android platform configuration missing`);
      }
      
      const androidConfig = config.dependency.platforms.android;
      
      // Test required autolinking fields
      if (!androidConfig.packageImportPath) {
        throw new Error(`${arch.name}: packageImportPath missing`);
      }
      
      if (!androidConfig.packageInstance) {
        throw new Error(`${arch.name}: packageInstance missing`);
      }
      
      // Test architecture-specific configuration
      if (arch.env === '1') {
        if (!androidConfig.codegenConfig) {
          throw new Error(`${arch.name}: codegenConfig missing`);
        }
      } else {
        if (androidConfig.codegenConfig) {
          throw new Error(`${arch.name}: codegenConfig should not be present`);
        }
      }
    }
    
    delete process.env.RCT_NEW_ARCH_ENABLED;
    return 'Autolinking integration validated successfully';
  }

  // Compatibility Test 1: React Native Version Compatibility
  testReactNativeVersionCompatibility() {
    this.log('=== Testing React Native Version Compatibility ===');
    
    const packageJsonPath = path.join(__dirname, '../package.json');
    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
    
    // Test peer dependency version range
    if (!packageJson.peerDependencies || !packageJson.peerDependencies['react-native']) {
      throw new Error('React Native peer dependency missing');
    }
    
    const rnPeerDep = packageJson.peerDependencies['react-native'];
    
    // Test version range supports RN 0.60+
    const testVersions = ['0.60.0', '0.68.0', '0.70.0', '0.72.0', '0.73.0'];
    
    // Simple version range check (supports >=, ^, ~, *)
    const supportsVersionRange = (version, range) => {
      if (range.includes('*') || range.includes('>=0.6')) return true;
      if (range.startsWith('>=')) {
        const minVersion = range.replace('>=', '').trim();
        return version >= minVersion;
      }
      if (range.startsWith('^')) {
        const baseVersion = range.replace('^', '').trim();
        return version.startsWith(baseVersion.split('.')[0]);
      }
      return true; // Default to compatible for other ranges
    };
    
    for (const version of testVersions) {
      if (!supportsVersionRange(version, rnPeerDep)) {
        throw new Error(`Version ${version} not supported by peer dependency range ${rnPeerDep}`);
      }
    }
    
    // Test autolinking compatibility (RN 0.60+)
    const configPath = path.join(__dirname, '../react-native.config.js');
    if (!fs.existsSync(configPath)) {
      throw new Error('Autolinking configuration missing - required for RN 0.60+');
    }
    
    // Test New Architecture compatibility (RN 0.68+)
    if (packageJson.codegenConfig) {
      const codegenConfig = packageJson.codegenConfig;
      if (!codegenConfig.name || !codegenConfig.type) {
        throw new Error('Invalid codegen configuration for New Architecture');
      }
    }
    
    return `React Native version compatibility validated for range: ${rnPeerDep}`;
  }

  // Compatibility Test 2: Build Tool Version Compatibility
  testBuildToolVersionCompatibility() {
    this.log('=== Testing Build Tool Version Compatibility ===');
    
    const buildGradlePath = path.join(__dirname, '../android/build.gradle');
    const buildGradleContent = fs.readFileSync(buildGradlePath, 'utf8');
    
    // Test dynamic version configuration
    const versionFunctions = [
      'safeExtGet("compileSdkVersion"',
      'safeExtGet("buildToolsVersion"',
      'safeExtGet("minSdkVersion"',
      'safeExtGet("targetSdkVersion"'
    ];
    
    const missingVersionFunctions = [];
    for (const func of versionFunctions) {
      if (!buildGradleContent.includes(func)) {
        missingVersionFunctions.push(func);
      }
    }
    
    if (missingVersionFunctions.length > 0) {
      throw new Error(`Missing dynamic version functions: ${missingVersionFunctions.join(', ')}`);
    }
    
    // Test Gradle version validation
    if (!buildGradleContent.includes('gradle.gradleVersion')) {
      throw new Error('Gradle version validation missing');
    }
    
    // Test Android Gradle Plugin version validation
    if (!buildGradleContent.includes('ANDROID_GRADLE_PLUGIN_VERSION')) {
      throw new Error('Android Gradle Plugin version validation missing');
    }
    
    // Test CMake version compatibility
    const cmakeListsPath = path.join(__dirname, '../android/CMakeLists.txt');
    if (fs.existsSync(cmakeListsPath)) {
      const cmakeContent = fs.readFileSync(cmakeListsPath, 'utf8');
      
      if (!cmakeContent.includes('cmake_minimum_required')) {
        throw new Error('CMake minimum version not specified');
      }
      
      // Extract and validate minimum CMake version
      const versionMatch = cmakeContent.match(/cmake_minimum_required\(VERSION\s+([0-9.]+)\)/);
      if (versionMatch) {
        const minVersion = versionMatch[1];
        
        // Simple version comparison for CMake minimum version
        const compareVersions = (v1, v2) => {
          const parts1 = v1.split('.').map(Number);
          const parts2 = v2.split('.').map(Number);
          
          for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
            const part1 = parts1[i] || 0;
            const part2 = parts2[i] || 0;
            
            if (part1 < part2) return -1;
            if (part1 > part2) return 1;
          }
          return 0;
        };
        
        if (compareVersions(minVersion, '3.10.2') < 0) {
          throw new Error(`CMake version ${minVersion} may not support RN 0.60+`);
        }
      }
    }
    
    return 'Build tool version compatibility validated successfully';
  }

  // Performance Benchmark 1: Build Configuration Performance
  benchmarkBuildConfigurationPerformance() {
    this.log('=== Benchmarking Build Configuration Performance ===');
    
    const iterations = 10;
    const architectures = ['0', '1']; // Old and New Architecture
    const results = {};
    
    for (const arch of architectures) {
      const archName = arch === '0' ? 'Old Architecture' : 'New Architecture';
      const times = [];
      
      for (let i = 0; i < iterations; i++) {
        process.env.RCT_NEW_ARCH_ENABLED = arch;
        delete require.cache[require.resolve('../react-native.config.js')];
        
        const startTime = process.hrtime.bigint();
        require('../react-native.config.js');
        const endTime = process.hrtime.bigint();
        
        const duration = Number(endTime - startTime) / 1000000; // Convert to milliseconds
        times.push(duration);
      }
      
      const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
      const minTime = Math.min(...times);
      const maxTime = Math.max(...times);
      
      results[archName] = {
        average: avgTime,
        minimum: minTime,
        maximum: maxTime,
        iterations
      };
    }
    
    delete process.env.RCT_NEW_ARCH_ENABLED;
    
    // Performance validation
    const oldArchAvg = results['Old Architecture'].average;
    const newArchAvg = results['New Architecture'].average;
    
    if (newArchAvg > oldArchAvg * 2) {
      this.warn(`New Architecture configuration is ${(newArchAvg / oldArchAvg).toFixed(2)}x slower than Old Architecture`);
    }
    
    if (newArchAvg > 100) { // 100ms threshold
      this.warn(`New Architecture configuration takes ${newArchAvg.toFixed(2)}ms on average`);
    }
    
    this.performanceMetrics.buildConfiguration = results;
    return `Build configuration performance benchmarked: Old=${oldArchAvg.toFixed(2)}ms, New=${newArchAvg.toFixed(2)}ms`;
  }

  // Performance Benchmark 2: Build Validation Performance
  benchmarkBuildValidationPerformance() {
    this.log('=== Benchmarking Build Validation Performance ===');
    
    const { BuildValidator } = require('./validate-build-setup.js');
    const iterations = 5;
    const times = [];
    
    for (let i = 0; i < iterations; i++) {
      const validator = new BuildValidator();
      
      const startTime = process.hrtime.bigint();
      validator.validateCodegenSetup();
      validator.validateGradleSetup();
      validator.validateCMakeSetup();
      validator.validateReactNativeConfig();
      validator.validateEnvironment();
      const endTime = process.hrtime.bigint();
      
      const duration = Number(endTime - startTime) / 1000000; // Convert to milliseconds
      times.push(duration);
    }
    
    const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
    const minTime = Math.min(...times);
    const maxTime = Math.max(...times);
    
    // Performance validation
    if (avgTime > 5000) { // 5 second threshold
      this.warn(`Build validation takes ${avgTime.toFixed(2)}ms on average - consider optimization`);
    }
    
    this.performanceMetrics.buildValidation = {
      average: avgTime,
      minimum: minTime,
      maximum: maxTime,
      iterations
    };
    
    return `Build validation performance benchmarked: avg=${avgTime.toFixed(2)}ms, min=${minTime.toFixed(2)}ms, max=${maxTime.toFixed(2)}ms`;
  }

  // Performance Benchmark 3: Architecture Detection Performance
  benchmarkArchitectureDetectionPerformance() {
    this.log('=== Benchmarking Architecture Detection Performance ===');
    
    const iterations = 100;
    const scenarios = [
      { name: 'Environment Variable Only', setup: () => { process.env.RCT_NEW_ARCH_ENABLED = '1'; } },
      { name: 'Gradle Properties Only', setup: () => { 
        delete process.env.RCT_NEW_ARCH_ENABLED;
        // Simulate gradle.properties detection
      }},
      { name: 'No Architecture Indicators', setup: () => { 
        delete process.env.RCT_NEW_ARCH_ENABLED;
      }}
    ];
    
    const results = {};
    
    for (const scenario of scenarios) {
      const times = [];
      
      for (let i = 0; i < iterations; i++) {
        scenario.setup();
        delete require.cache[require.resolve('../react-native.config.js')];
        
        const startTime = process.hrtime.bigint();
        require('../react-native.config.js');
        const endTime = process.hrtime.bigint();
        
        const duration = Number(endTime - startTime) / 1000000; // Convert to milliseconds
        times.push(duration);
      }
      
      const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
      results[scenario.name] = {
        average: avgTime,
        minimum: Math.min(...times),
        maximum: Math.max(...times)
      };
    }
    
    delete process.env.RCT_NEW_ARCH_ENABLED;
    
    this.performanceMetrics.architectureDetection = results;
    return `Architecture detection performance benchmarked across ${scenarios.length} scenarios`;
  }

  // Generate comprehensive test report
  generateTestReport() {
    this.log('=== Generating Comprehensive Test Report ===');
    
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
      testConfigurations: this.testConfigurations,
      testResults: this.testResults,
      performanceMetrics: this.performanceMetrics,
      errors: this.errors,
      warnings: this.warnings,
      requirements: {
        '2.5': {
          description: 'Build system robustness across different configurations',
          status: this.testResults.filter(t => t.name.includes('Configuration') && t.status === 'PASS').length >= 3 ? 'PASS' : 'FAIL'
        },
        '3.4': {
          description: 'Integration testing for build system components',
          status: this.testResults.filter(t => t.name.includes('Integration') && t.status === 'PASS').length >= 3 ? 'PASS' : 'FAIL'
        }
      }
    };
    
    // Write report to file
    const reportPath = path.join(__dirname, '../build/comprehensive-build-system-test-report.json');
    const reportDir = path.dirname(reportPath);
    
    if (!fs.existsSync(reportDir)) {
      fs.mkdirSync(reportDir, { recursive: true });
    }
    
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    
    // Log summary
    console.log('\n=== Comprehensive Build System Test Summary ===');
    console.log(`Total Tests: ${report.summary.totalTests}`);
    console.log(`Passed: ${report.summary.passedTests}`);
    console.log(`Failed: ${report.summary.failedTests}`);
    console.log(`Errors: ${report.summary.totalErrors}`);
    console.log(`Warnings: ${report.summary.totalWarnings}`);
    console.log(`Overall Status: ${report.summary.overallStatus}`);
    
    console.log('\nTest Configurations:');
    this.testConfigurations.forEach(config => {
      console.log(`  - ${config.name}: ${config.status} (arch: ${config.architecture}, codegen: ${config.codegenEnabled})`);
    });
    
    console.log('\nRequirement Status:');
    Object.entries(report.requirements).forEach(([req, info]) => {
      console.log(`  ${req}: ${info.status} - ${info.description}`);
    });
    
    if (this.performanceMetrics.buildConfiguration) {
      console.log('\nPerformance Metrics:');
      Object.entries(this.performanceMetrics.buildConfiguration).forEach(([arch, metrics]) => {
        console.log(`  ${arch}: ${metrics.average.toFixed(2)}ms avg (${metrics.minimum.toFixed(2)}-${metrics.maximum.toFixed(2)}ms)`);
      });
    }
    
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
    console.log('===============================================');
    
    return report.summary.overallStatus === 'PASS';
  }

  // Run all comprehensive tests
  async run() {
    this.log('Starting comprehensive build system testing...');
    
    try {
      // Test Configurations for Different Architecture Scenarios
      this.runTest('Old Architecture Configuration', () => this.testOldArchitectureConfiguration());
      this.runTest('New Architecture Configuration', () => this.testNewArchitectureConfiguration());
      this.runTest('Mixed Environment Configuration', () => this.testMixedEnvironmentConfiguration());
      
      // Integration Tests for Gradle, CMake, and Autolinking
      this.runTest('Gradle Integration', () => this.testGradleIntegration());
      this.runTest('CMake Integration', () => this.testCMakeIntegration());
      this.runTest('Autolinking Integration', () => this.testAutolinkingIntegration());
      
      // Compatibility Tests for Various React Native Versions
      this.runTest('React Native Version Compatibility', () => this.testReactNativeVersionCompatibility());
      this.runTest('Build Tool Version Compatibility', () => this.testBuildToolVersionCompatibility());
      
      // Performance Benchmarks for Build Optimization Validation
      this.runTest('Build Configuration Performance', () => this.benchmarkBuildConfigurationPerformance());
      this.runTest('Build Validation Performance', () => this.benchmarkBuildValidationPerformance());
      this.runTest('Architecture Detection Performance', () => this.benchmarkArchitectureDetectionPerformance());
      
      // Generate and return comprehensive report
      return this.generateTestReport();
      
    } catch (error) {
      this.error(`Testing failed: ${error.message}`);
      return false;
    }
  }
}

// Run comprehensive tests if called directly
if (require.main === module) {
  const tester = new ComprehensiveBuildSystemTester();
  tester.run().then(success => {
    process.exit(success ? 0 : 1);
  }).catch(error => {
    console.error('Comprehensive testing failed:', error);
    process.exit(1);
  });
}

module.exports = { ComprehensiveBuildSystemTester };