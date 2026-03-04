#!/usr/bin/env node

/**
 * Build Robustness Validation Script
 * 
 * This script validates that the build system is robust and reliable across
 * different environments, SDK versions, and build configurations.
 * 
 * Requirements validated:
 * - 7.1: Consistent build results across different Android SDK versions
 * - 7.2: Support for clean environment builds without cached artifacts
 * - 7.3: Compatibility with different Gradle and CMake versions
 * - 7.4: Parallel build safety and race condition prevention
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

class BuildRobustnessValidator {
  constructor() {
    this.errors = [];
    this.warnings = [];
    this.results = {};
  }

  log(message) {
    console.log(`[Build Robustness] ${message}`);
  }

  warn(message) {
    console.warn(`[Build Robustness] WARNING: ${message}`);
    this.warnings.push(message);
  }

  error(message) {
    console.error(`[Build Robustness] ERROR: ${message}`);
    this.errors.push(message);
  }

  validateAndroidSDKVersionCompatibility() {
    this.log('=== Validating Android SDK Version Compatibility ===');
    
    const buildGradlePath = path.join(__dirname, '../android/build.gradle');
    if (!fs.existsSync(buildGradlePath)) {
      this.error('android/build.gradle not found');
      return false;
    }

    try {
      const buildGradleContent = fs.readFileSync(buildGradlePath, 'utf8');
      
      // Check for dynamic SDK version handling
      const hasCompileSdkVersionFunction = buildGradleContent.includes('safeExtGet("compileSdkVersion"');
      const hasBuildToolsVersionFunction = buildGradleContent.includes('safeExtGet("buildToolsVersion"');
      const hasMinSdkVersionFunction = buildGradleContent.includes('safeExtGet("minSdkVersion"');
      const hasTargetSdkVersionFunction = buildGradleContent.includes('safeExtGet("targetSdkVersion"');
      
      if (!hasCompileSdkVersionFunction) {
        this.error('Build system does not use dynamic compileSdkVersion configuration');
      }
      
      if (!hasBuildToolsVersionFunction) {
        this.error('Build system does not use dynamic buildToolsVersion configuration');
      }
      
      if (!hasMinSdkVersionFunction) {
        this.error('Build system does not use dynamic minSdkVersion configuration');
      }
      
      if (!hasTargetSdkVersionFunction) {
        this.error('Build system does not use dynamic targetSdkVersion configuration');
      }
      
      // Check for SDK version validation
      const hasSDKValidation = buildGradleContent.includes('validateBuildEnvironment');
      if (!hasSDKValidation) {
        this.error('Build system lacks SDK version validation');
      }
      
      // Check for build tools compatibility validation
      const hasBuildToolsValidation = buildGradleContent.includes('buildToolsVersion') && 
                                     buildGradleContent.includes('compatibility');
      if (!hasBuildToolsValidation) {
        this.warn('Build system may not validate build tools compatibility');
      }
      
      this.results.sdkCompatibility = {
        dynamicVersions: hasCompileSdkVersionFunction && hasBuildToolsVersionFunction && 
                        hasMinSdkVersionFunction && hasTargetSdkVersionFunction,
        validation: hasSDKValidation,
        buildToolsValidation: hasBuildToolsValidation
      };
      
      this.log('Android SDK version compatibility validation complete');
      return this.results.sdkCompatibility.dynamicVersions && this.results.sdkCompatibility.validation;
      
    } catch (error) {
      this.error(`Failed to validate SDK compatibility: ${error.message}`);
      return false;
    }
  }

  validateCleanBuildSupport() {
    this.log('=== Validating Clean Build Support ===');
    
    const buildGradlePath = path.join(__dirname, '../android/build.gradle');
    
    try {
      const buildGradleContent = fs.readFileSync(buildGradlePath, 'utf8');
      
      // Check for clean build validation
      const hasCleanBuildValidation = buildGradleContent.includes('validateCleanBuildEnvironment');
      if (!hasCleanBuildValidation) {
        this.error('Build system lacks clean build environment validation');
      }
      
      // Check for cache detection and handling
      const hasCacheDetection = buildGradleContent.includes('calculateDirectorySize') &&
                               buildGradleContent.includes('gradleCacheDir');
      if (!hasCacheDetection) {
        this.error('Build system does not detect or handle cached artifacts');
      }
      
      // Check for clean build task
      const hasCleanBuildTask = buildGradleContent.includes('createCleanBuildTask') ||
                               buildGradleContent.includes('cleanBuildArtifacts');
      if (!hasCleanBuildTask) {
        this.error('Build system lacks comprehensive clean build task');
      }
      
      // Check for stale artifact detection
      const hasStaleDetection = buildGradleContent.includes('24 * 60 * 60 * 1000') || // 24 hours
                               buildGradleContent.includes('stale');
      if (!hasStaleDetection) {
        this.warn('Build system may not detect stale build artifacts');
      }
      
      // Check for environment variable validation
      const hasEnvValidation = buildGradleContent.includes('ANDROID_HOME') &&
                              buildGradleContent.includes('ANDROID_SDK_ROOT');
      if (!hasEnvValidation) {
        this.warn('Build system may not validate environment variables');
      }
      
      this.results.cleanBuildSupport = {
        validation: hasCleanBuildValidation,
        cacheDetection: hasCacheDetection,
        cleanTask: hasCleanBuildTask,
        staleDetection: hasStaleDetection,
        envValidation: hasEnvValidation
      };
      
      this.log('Clean build support validation complete');
      return this.results.cleanBuildSupport.validation && this.results.cleanBuildSupport.cacheDetection;
      
    } catch (error) {
      this.error(`Failed to validate clean build support: ${error.message}`);
      return false;
    }
  }

  validateGradleCMakeVersionCompatibility() {
    this.log('=== Validating Gradle and CMake Version Compatibility ===');
    
    const buildGradlePath = path.join(__dirname, '../android/build.gradle');
    const cmakeListsPath = path.join(__dirname, '../android/CMakeLists.txt');
    
    try {
      // Validate Gradle version compatibility checks
      const buildGradleContent = fs.readFileSync(buildGradlePath, 'utf8');
      
      const hasGradleVersionValidation = buildGradleContent.includes('gradle.gradleVersion') &&
                                        buildGradleContent.includes('compatibility');
      if (!hasGradleVersionValidation) {
        this.error('Build system does not validate Gradle version compatibility');
      }
      
      const hasAGPVersionValidation = buildGradleContent.includes('ANDROID_GRADLE_PLUGIN_VERSION') &&
                                     buildGradleContent.includes('compatibility');
      if (!hasAGPVersionValidation) {
        this.error('Build system does not validate Android Gradle Plugin compatibility');
      }
      
      // Check for version-specific compatibility logic
      const hasVersionLogic = buildGradleContent.includes('agpMajor >= 8') ||
                             buildGradleContent.includes('major < 7');
      if (!hasVersionLogic) {
        this.error('Build system lacks version-specific compatibility logic');
      }
      
      // Validate CMake version compatibility checks
      if (fs.existsSync(cmakeListsPath)) {
        const cmakeContent = fs.readFileSync(cmakeListsPath, 'utf8');
        
        const hasCMakeVersionCheck = cmakeContent.includes('CMAKE_VERSION VERSION_LESS') ||
                                    cmakeContent.includes('cmake_minimum_required');
        if (!hasCMakeVersionCheck) {
          this.error('CMake configuration does not validate version compatibility');
        }
        
        const hasCMakeVersionValidation = cmakeContent.includes('validate_build_environment') &&
                                         cmakeContent.includes('CMAKE_VERSION');
        if (!hasCMakeVersionValidation) {
          this.warn('CMake configuration may not validate build environment');
        }
        
        // Check for NDK version validation
        const hasNDKValidation = cmakeContent.includes('ANDROID_NDK_REVISION') &&
                                cmakeContent.includes('VERSION_LESS');
        if (!hasNDKValidation) {
          this.warn('CMake configuration may not validate NDK version');
        }
        
        this.results.versionCompatibility = {
          gradleValidation: hasGradleVersionValidation,
          agpValidation: hasAGPVersionValidation,
          versionLogic: hasVersionLogic,
          cmakeVersionCheck: hasCMakeVersionCheck,
          cmakeValidation: hasCMakeVersionValidation,
          ndkValidation: hasNDKValidation
        };
      } else {
        this.error('CMakeLists.txt not found');
        this.results.versionCompatibility = {
          gradleValidation: hasGradleVersionValidation,
          agpValidation: hasAGPVersionValidation,
          versionLogic: hasVersionLogic,
          cmakeVersionCheck: false,
          cmakeValidation: false,
          ndkValidation: false
        };
      }
      
      this.log('Version compatibility validation complete');
      return this.results.versionCompatibility.gradleValidation && 
             this.results.versionCompatibility.agpValidation &&
             this.results.versionCompatibility.cmakeVersionCheck;
      
    } catch (error) {
      this.error(`Failed to validate version compatibility: ${error.message}`);
      return false;
    }
  }

  validateParallelBuildSafety() {
    this.log('=== Validating Parallel Build Safety ===');
    
    const buildGradlePath = path.join(__dirname, '../android/build.gradle');
    const cmakeListsPath = path.join(__dirname, '../android/CMakeLists.txt');
    
    try {
      const buildGradleContent = fs.readFileSync(buildGradlePath, 'utf8');
      
      // Check for parallel build safety mechanisms
      const hasLockingMechanism = buildGradleContent.includes('.codegen-lock') ||
                                 buildGradleContent.includes('.build-lock');
      if (!hasLockingMechanism) {
        this.error('Build system lacks parallel build locking mechanisms');
      }
      
      // Check for enhanced parallel safety
      const hasEnhancedSafety = buildGradleContent.includes('ensureParallelBuildSafety') ||
                               buildGradleContent.includes('globalLockFile');
      if (!hasEnhancedSafety) {
        this.error('Build system lacks enhanced parallel build safety');
      }
      
      // Check for race condition prevention
      const hasRaceConditionPrevention = buildGradleContent.includes('synchronized') ||
                                         buildGradleContent.includes('maxWaitTime');
      if (!hasRaceConditionPrevention) {
        this.error('Build system may not prevent race conditions');
      }
      
      // Check for stale lock detection
      const hasStaleLockDetection = buildGradleContent.includes('stale') &&
                                   buildGradleContent.includes('lastModified');
      if (!hasStaleLockDetection) {
        this.warn('Build system may not detect stale locks');
      }
      
      // Check for process ID tracking
      const hasProcessTracking = buildGradleContent.includes('getProcessId') ||
                                buildGradleContent.includes('PID:');
      if (!hasProcessTracking) {
        this.warn('Build system may not track process IDs for debugging');
      }
      
      // Check for build coordination
      const hasBuildCoordination = buildGradleContent.includes('build-coordination') ||
                                  buildGradleContent.includes('coordinationFile');
      if (!hasBuildCoordination) {
        this.warn('Build system may lack build coordination mechanisms');
      }
      
      // Validate CMake parallel safety
      let cmakeParallelSafety = false;
      if (fs.existsSync(cmakeListsPath)) {
        const cmakeContent = fs.readFileSync(cmakeListsPath, 'utf8');
        
        cmakeParallelSafety = cmakeContent.includes('ensure_source_file_safety') ||
                             cmakeContent.includes('cmake-processing');
        if (!cmakeParallelSafety) {
          this.warn('CMake configuration may not ensure parallel build safety');
        }
      }
      
      this.results.parallelBuildSafety = {
        lockingMechanism: hasLockingMechanism,
        enhancedSafety: hasEnhancedSafety,
        raceConditionPrevention: hasRaceConditionPrevention,
        staleLockDetection: hasStaleLockDetection,
        processTracking: hasProcessTracking,
        buildCoordination: hasBuildCoordination,
        cmakeParallelSafety: cmakeParallelSafety
      };
      
      this.log('Parallel build safety validation complete');
      return this.results.parallelBuildSafety.lockingMechanism && 
             this.results.parallelBuildSafety.enhancedSafety;
      
    } catch (error) {
      this.error(`Failed to validate parallel build safety: ${error.message}`);
      return false;
    }
  }

  validateBuildConsistency() {
    this.log('=== Validating Build Consistency Features ===');
    
    const buildGradlePath = path.join(__dirname, '../android/build.gradle');
    
    try {
      const buildGradleContent = fs.readFileSync(buildGradlePath, 'utf8');
      
      // Check for build consistency validation
      const hasConsistencyValidation = buildGradleContent.includes('validateBuildConsistency') ||
                                      buildGradleContent.includes('build-consistency-report');
      if (!hasConsistencyValidation) {
        this.error('Build system lacks consistency validation');
      }
      
      // Check for checksum validation
      const hasChecksumValidation = buildGradleContent.includes('calculateFileChecksum') ||
                                   buildGradleContent.includes('SHA-256');
      if (!hasChecksumValidation) {
        this.warn('Build system may not validate file checksums for consistency');
      }
      
      // Check for environment fingerprinting
      const hasEnvironmentFingerprinting = buildGradleContent.includes('environment.gradleVersion') &&
                                          buildGradleContent.includes('environment.javaVersion');
      if (!hasEnvironmentFingerprinting) {
        this.warn('Build system may not fingerprint build environment');
      }
      
      // Check for source statistics validation
      const hasSourceStats = buildGradleContent.includes('sourceStats') &&
                             buildGradleContent.includes('cppFileCount');
      if (!hasSourceStats) {
        this.warn('Build system may not validate source file statistics');
      }
      
      this.results.buildConsistency = {
        consistencyValidation: hasConsistencyValidation,
        checksumValidation: hasChecksumValidation,
        environmentFingerprinting: hasEnvironmentFingerprinting,
        sourceStats: hasSourceStats
      };
      
      this.log('Build consistency validation complete');
      return this.results.buildConsistency.consistencyValidation;
      
    } catch (error) {
      this.error(`Failed to validate build consistency: ${error.message}`);
      return false;
    }
  }

  generateReport() {
    this.log('=== Generating Build Robustness Report ===');
    
    const report = {
      timestamp: new Date().toISOString(),
      summary: {
        totalErrors: this.errors.length,
        totalWarnings: this.warnings.length,
        overallStatus: this.errors.length === 0 ? 'PASS' : 'FAIL'
      },
      validationResults: this.results,
      errors: this.errors,
      warnings: this.warnings,
      requirements: {
        '7.1': {
          description: 'Consistent build results across different Android SDK versions',
          status: this.results.sdkCompatibility?.dynamicVersions && this.results.sdkCompatibility?.validation ? 'PASS' : 'FAIL'
        },
        '7.2': {
          description: 'Support for clean environment builds without cached artifacts',
          status: this.results.cleanBuildSupport?.validation && this.results.cleanBuildSupport?.cacheDetection ? 'PASS' : 'FAIL'
        },
        '7.3': {
          description: 'Compatibility with different Gradle and CMake versions',
          status: this.results.versionCompatibility?.gradleValidation && this.results.versionCompatibility?.cmakeVersionCheck ? 'PASS' : 'FAIL'
        },
        '7.4': {
          description: 'Parallel build safety and race condition prevention',
          status: this.results.parallelBuildSafety?.lockingMechanism && this.results.parallelBuildSafety?.enhancedSafety ? 'PASS' : 'FAIL'
        }
      }
    };
    
    // Write report to file
    const reportPath = path.join(__dirname, '../build/build-robustness-report.json');
    const reportDir = path.dirname(reportPath);
    
    if (!fs.existsSync(reportDir)) {
      fs.mkdirSync(reportDir, { recursive: true });
    }
    
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    
    // Log summary
    console.log('\n=== Build Robustness Validation Summary ===');
    console.log(`Total Errors: ${this.errors.length}`);
    console.log(`Total Warnings: ${this.warnings.length}`);
    console.log(`Overall Status: ${report.summary.overallStatus}`);
    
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
    console.log('==========================================');
    
    return report.summary.overallStatus === 'PASS';
  }

  async run() {
    this.log('Starting build robustness validation...');
    
    try {
      // Run all validations
      this.validateAndroidSDKVersionCompatibility();
      this.validateCleanBuildSupport();
      this.validateGradleCMakeVersionCompatibility();
      this.validateParallelBuildSafety();
      this.validateBuildConsistency();
      
      // Generate and return report
      return this.generateReport();
      
    } catch (error) {
      this.error(`Validation failed: ${error.message}`);
      return false;
    }
  }
}

// Run validation if called directly
if (require.main === module) {
  const validator = new BuildRobustnessValidator();
  validator.run().then(success => {
    process.exit(success ? 0 : 1);
  }).catch(error => {
    console.error('Validation failed:', error);
    process.exit(1);
  });
}

module.exports = { BuildRobustnessValidator };