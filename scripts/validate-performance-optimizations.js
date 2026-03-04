#!/usr/bin/env node

/**
 * Performance Optimization Validation Script
 * 
 * This script validates that all build performance optimizations are properly implemented
 * and functioning as expected. It checks for:
 * 
 * 1. Codegen output caching
 * 2. Incremental compilation support
 * 3. CMake performance optimizations
 * 4. Build artifact cleanup
 * 5. Gradle daemon optimizations
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

class PerformanceOptimizationValidator {
  constructor() {
    this.errors = [];
    this.warnings = [];
    this.info = [];
    this.projectRoot = path.resolve(__dirname, '..');
  }

  log(level, message) {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] ${level.toUpperCase()}: ${message}`;
    
    switch (level) {
      case 'error':
        this.errors.push(message);
        console.error(`❌ ${logMessage}`);
        break;
      case 'warning':
        this.warnings.push(message);
        console.warn(`⚠️  ${logMessage}`);
        break;
      case 'info':
        this.info.push(message);
        console.log(`ℹ️  ${logMessage}`);
        break;
    }
  }

  validateCodegenCaching() {
    this.log('info', 'Validating codegen output caching...');
    
    const buildGradlePath = path.join(this.projectRoot, 'android', 'build.gradle');
    if (!fs.existsSync(buildGradlePath)) {
      this.log('error', 'android/build.gradle not found');
      return false;
    }
    
    const buildGradleContent = fs.readFileSync(buildGradlePath, 'utf8');
    
    // Check for codegen caching functions
    const requiredFunctions = [
      'isCodegenOutputCurrent',
      'createCodegenCacheKey',
      'isCodegenCacheValid',
      'updateCodegenCache',
      'shouldSkipUnnecessaryCodegenSteps',
      'setupCodegenOutputCaching'
    ];
    
    let missingFunctions = [];
    requiredFunctions.forEach(func => {
      if (!buildGradleContent.includes(func)) {
        missingFunctions.push(func);
      }
    });
    
    if (missingFunctions.length > 0) {
      this.log('error', `Missing codegen caching functions: ${missingFunctions.join(', ')}`);
      return false;
    }
    
    // Check for cache directory setup
    if (!buildGradleContent.includes('.codegen-cache')) {
      this.log('error', 'Codegen cache directory setup not found');
      return false;
    }
    
    // Check for cache key generation
    if (!buildGradleContent.includes('calculateFileChecksum')) {
      this.log('error', 'Cache key generation logic not found');
      return false;
    }
    
    this.log('info', 'Codegen caching validation passed');
    return true;
  }

  validateIncrementalCompilation() {
    this.log('info', 'Validating incremental compilation support...');
    
    const buildGradlePath = path.join(this.projectRoot, 'android', 'build.gradle');
    const cmakeListsPath = path.join(this.projectRoot, 'android', 'CMakeLists.txt');
    
    if (!fs.existsSync(buildGradlePath) || !fs.existsSync(cmakeListsPath)) {
      this.log('error', 'Build configuration files not found');
      return false;
    }
    
    const buildGradleContent = fs.readFileSync(buildGradlePath, 'utf8');
    const cmakeContent = fs.readFileSync(cmakeListsPath, 'utf8');
    
    // Check Gradle incremental compilation settings
    if (!buildGradleContent.includes('enableIncrementalCompilation')) {
      this.log('error', 'Incremental compilation function not found in Gradle');
      return false;
    }
    
    if (!buildGradleContent.includes('CMAKE_BUILD_PARALLEL_LEVEL')) {
      this.log('error', 'Parallel build configuration not found');
      return false;
    }
    
    // Check CMake incremental compilation optimizations
    if (!cmakeContent.includes('CMAKE_EXPORT_COMPILE_COMMANDS')) {
      this.log('warning', 'CMake compile commands export not enabled');
    }
    
    if (!cmakeContent.includes('CMAKE_BUILD_PARALLEL_LEVEL')) {
      this.log('warning', 'CMake parallel build level not configured');
    }
    
    // Check for compiler caching
    if (buildGradleContent.includes('ccache') || cmakeContent.includes('ccache')) {
      this.log('info', 'Compiler caching (ccache) support detected');
    } else {
      this.log('warning', 'Compiler caching (ccache) not configured');
    }
    
    this.log('info', 'Incremental compilation validation passed');
    return true;
  }

  validateCMakeOptimizations() {
    this.log('info', 'Validating CMake performance optimizations...');
    
    const cmakeListsPath = path.join(this.projectRoot, 'android', 'CMakeLists.txt');
    if (!fs.existsSync(cmakeListsPath)) {
      this.log('error', 'android/CMakeLists.txt not found');
      return false;
    }
    
    const cmakeContent = fs.readFileSync(cmakeListsPath, 'utf8');
    
    // Check for performance optimization function
    if (!cmakeContent.includes('optimize_cmake_performance')) {
      this.log('error', 'CMake performance optimization function not found');
      return false;
    }
    
    // Check for compiler flag optimizations
    const requiredOptimizations = [
      'CMAKE_CXX_FLAGS_RELEASE',
      'CMAKE_C_FLAGS_RELEASE',
      'CMAKE_SHARED_LINKER_FLAGS',
      'CMAKE_FIND_USE_CMAKE_PATH FALSE'
    ];
    
    let missingOptimizations = [];
    requiredOptimizations.forEach(opt => {
      if (!cmakeContent.includes(opt)) {
        missingOptimizations.push(opt);
      }
    });
    
    if (missingOptimizations.length > 0) {
      this.log('warning', `Missing CMake optimizations: ${missingOptimizations.join(', ')}`);
    }
    
    // Check for link-time optimization
    if (cmakeContent.includes('-flto')) {
      this.log('info', 'Link-time optimization (LTO) enabled');
    } else {
      this.log('warning', 'Link-time optimization (LTO) not enabled');
    }
    
    // Check for file system operation minimization
    if (cmakeContent.includes('CMAKE_FIND_USE_CMAKE_ENVIRONMENT_PATH FALSE')) {
      this.log('info', 'File system operation minimization enabled');
    } else {
      this.log('warning', 'File system operation minimization not fully configured');
    }
    
    this.log('info', 'CMake optimization validation passed');
    return true;
  }

  validateBuildArtifactCleanup() {
    this.log('info', 'Validating build artifact cleanup...');
    
    const buildGradlePath = path.join(this.projectRoot, 'android', 'build.gradle');
    if (!fs.existsSync(buildGradlePath)) {
      this.log('error', 'android/build.gradle not found');
      return false;
    }
    
    const buildGradleContent = fs.readFileSync(buildGradlePath, 'utf8');
    
    // Check for cleanup functions
    const cleanupFunctions = [
      'performIntelligentBuildCleanup',
      'createCleanBuildTask',
      'calculateDirectorySize'
    ];
    
    let missingCleanupFunctions = [];
    cleanupFunctions.forEach(func => {
      if (!buildGradleContent.includes(func)) {
        missingCleanupFunctions.push(func);
      }
    });
    
    if (missingCleanupFunctions.length > 0) {
      this.log('error', `Missing cleanup functions: ${missingCleanupFunctions.join(', ')}`);
      return false;
    }
    
    // Check for stale file cleanup logic
    if (!buildGradleContent.includes('cutoffTime') || !buildGradleContent.includes('lastModified')) {
      this.log('error', 'Stale file cleanup logic not found');
      return false;
    }
    
    // Check for empty directory cleanup
    if (!buildGradleContent.includes('listFiles()?.length == 0')) {
      this.log('warning', 'Empty directory cleanup not implemented');
    }
    
    this.log('info', 'Build artifact cleanup validation passed');
    return true;
  }

  validateGradleOptimizations() {
    this.log('info', 'Validating Gradle daemon optimizations...');
    
    const buildGradlePath = path.join(this.projectRoot, 'android', 'build.gradle');
    const gradlePropsPath = path.join(this.projectRoot, 'gradle.properties');
    
    if (!fs.existsSync(buildGradlePath)) {
      this.log('error', 'android/build.gradle not found');
      return false;
    }
    
    const buildGradleContent = fs.readFileSync(buildGradlePath, 'utf8');
    
    // Check for Gradle optimization function
    if (!buildGradleContent.includes('optimizeGradleDaemonSettings')) {
      this.log('error', 'Gradle daemon optimization function not found');
      return false;
    }
    
    // Check gradle.properties if it exists
    if (fs.existsSync(gradlePropsPath)) {
      const gradlePropsContent = fs.readFileSync(gradlePropsPath, 'utf8');
      
      // Check for performance settings
      const performanceSettings = [
        'org.gradle.parallel=true',
        'org.gradle.caching=true',
        'org.gradle.jvmargs'
      ];
      
      performanceSettings.forEach(setting => {
        const key = setting.split('=')[0];
        if (gradlePropsContent.includes(key)) {
          this.log('info', `Gradle performance setting found: ${key}`);
        } else {
          this.log('warning', `Gradle performance setting missing: ${key}`);
        }
      });
      
      // Check JVM heap size
      if (gradlePropsContent.includes('-Xmx')) {
        const heapMatch = gradlePropsContent.match(/-Xmx(\d+)([gG])/);
        if (heapMatch) {
          const heapSize = parseInt(heapMatch[1]);
          if (heapSize >= 4) {
            this.log('info', `Gradle heap size is adequate: ${heapSize}GB`);
          } else {
            this.log('warning', `Gradle heap size may be too small: ${heapSize}GB`);
          }
        }
      } else {
        this.log('warning', 'Gradle JVM heap size not configured');
      }
    } else {
      this.log('warning', 'gradle.properties not found - performance settings not configured');
    }
    
    this.log('info', 'Gradle optimization validation passed');
    return true;
  }

  validateBuildOutputCaching() {
    this.log('info', 'Validating build output caching...');
    
    const buildGradlePath = path.join(this.projectRoot, 'android', 'build.gradle');
    if (!fs.existsSync(buildGradlePath)) {
      this.log('error', 'android/build.gradle not found');
      return false;
    }
    
    const buildGradleContent = fs.readFileSync(buildGradlePath, 'utf8');
    
    // Check for build output caching function
    if (!buildGradleContent.includes('enableBuildOutputCaching')) {
      this.log('error', 'Build output caching function not found');
      return false;
    }
    
    // Check for task output caching
    if (!buildGradleContent.includes('outputs.cacheIf')) {
      this.log('error', 'Task output caching configuration not found');
      return false;
    }
    
    // Check for cached task types
    const cachedTasks = [
      'compileDebugJavaWithJavac',
      'compileReleaseJavaWithJavac',
      'compileDebugKotlin',
      'compileReleaseKotlin',
      'externalNativeBuildDebug',
      'externalNativeBuildRelease'
    ];
    
    let foundCachedTasks = 0;
    cachedTasks.forEach(task => {
      if (buildGradleContent.includes(task)) {
        foundCachedTasks++;
      }
    });
    
    if (foundCachedTasks < cachedTasks.length / 2) {
      this.log('warning', `Only ${foundCachedTasks}/${cachedTasks.length} task types configured for caching`);
    } else {
      this.log('info', `${foundCachedTasks}/${cachedTasks.length} task types configured for caching`);
    }
    
    this.log('info', 'Build output caching validation passed');
    return true;
  }

  validatePerformanceReporting() {
    this.log('info', 'Validating performance reporting...');
    
    const buildGradlePath = path.join(this.projectRoot, 'android', 'build.gradle');
    if (!fs.existsSync(buildGradlePath)) {
      this.log('error', 'android/build.gradle not found');
      return false;
    }
    
    const buildGradleContent = fs.readFileSync(buildGradlePath, 'utf8');
    
    // Check for performance report generation
    if (!buildGradleContent.includes('generatePerformanceReport')) {
      this.log('error', 'Performance report generation function not found');
      return false;
    }
    
    // Check for performance optimization task
    if (!buildGradleContent.includes('optimizeBuildPerformance')) {
      this.log('error', 'Performance optimization task not found');
      return false;
    }
    
    // Check for report file creation
    if (!buildGradleContent.includes('performance-optimization-report.json')) {
      this.log('error', 'Performance report file creation not found');
      return false;
    }
    
    this.log('info', 'Performance reporting validation passed');
    return true;
  }

  async runValidation() {
    console.log('🚀 Starting Performance Optimization Validation...\n');
    
    const validations = [
      () => this.validateCodegenCaching(),
      () => this.validateIncrementalCompilation(),
      () => this.validateCMakeOptimizations(),
      () => this.validateBuildArtifactCleanup(),
      () => this.validateGradleOptimizations(),
      () => this.validateBuildOutputCaching(),
      () => this.validatePerformanceReporting()
    ];
    
    let passedValidations = 0;
    
    for (const validation of validations) {
      try {
        if (validation()) {
          passedValidations++;
        }
      } catch (error) {
        this.log('error', `Validation failed with exception: ${error.message}`);
      }
    }
    
    console.log('\n📊 Validation Summary:');
    console.log(`✅ Passed: ${passedValidations}/${validations.length}`);
    console.log(`❌ Errors: ${this.errors.length}`);
    console.log(`⚠️  Warnings: ${this.warnings.length}`);
    console.log(`ℹ️  Info: ${this.info.length}`);
    
    if (this.errors.length > 0) {
      console.log('\n❌ Errors found:');
      this.errors.forEach((error, index) => {
        console.log(`  ${index + 1}. ${error}`);
      });
    }
    
    if (this.warnings.length > 0) {
      console.log('\n⚠️  Warnings:');
      this.warnings.forEach((warning, index) => {
        console.log(`  ${index + 1}. ${warning}`);
      });
    }
    
    // Generate validation report
    const report = {
      timestamp: new Date().toISOString(),
      validationResults: {
        total: validations.length,
        passed: passedValidations,
        failed: validations.length - passedValidations
      },
      errors: this.errors,
      warnings: this.warnings,
      info: this.info
    };
    
    const reportPath = path.join(this.projectRoot, 'build', 'performance-validation-report.json');
    const reportDir = path.dirname(reportPath);
    
    if (!fs.existsSync(reportDir)) {
      fs.mkdirSync(reportDir, { recursive: true });
    }
    
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    console.log(`\n📄 Validation report written to: ${reportPath}`);
    
    const success = this.errors.length === 0;
    console.log(`\n${success ? '✅' : '❌'} Performance optimization validation ${success ? 'PASSED' : 'FAILED'}`);
    
    return success;
  }
}

// Run validation if called directly
if (require.main === module) {
  const validator = new PerformanceOptimizationValidator();
  validator.runValidation().then(success => {
    process.exit(success ? 0 : 1);
  }).catch(error => {
    console.error('❌ Validation failed with error:', error);
    process.exit(1);
  });
}

module.exports = { PerformanceOptimizationValidator };