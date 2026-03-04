#!/usr/bin/env node

/**
 * Autolinking Integration Validation Script
 * 
 * This script validates that the React Native module is properly configured
 * for autolinking integration with both Old and New Architecture support.
 */

const fs = require('fs');
const path = require('path');

class AutolinkingValidator {
  constructor() {
    this.errors = [];
    this.warnings = [];
    this.info = [];
    this.rootDir = path.join(__dirname, '..');
  }

  validateReactNativeConfig() {
    console.log('=== Validating react-native.config.js ===');
    
    const configPath = path.join(this.rootDir, 'react-native.config.js');
    
    if (!fs.existsSync(configPath)) {
      this.errors.push('react-native.config.js not found');
      return false;
    }

    try {
      // Clear require cache to get fresh execution
      delete require.cache[require.resolve(configPath)];
      
      const config = require(configPath);
      
      // Validate basic structure
      if (!config.dependency) {
        this.errors.push('react-native.config.js missing dependency configuration');
        return false;
      }
      
      if (!config.dependency.platforms) {
        this.errors.push('react-native.config.js missing platforms configuration');
        return false;
      }
      
      if (!config.dependency.platforms.android) {
        this.errors.push('react-native.config.js missing Android platform configuration');
        return false;
      }
      
      const androidConfig = config.dependency.platforms.android;
      
      // Validate essential Android configuration
      if (!androidConfig.packageImportPath) {
        this.errors.push('Android config missing packageImportPath');
      } else if (!androidConfig.packageImportPath.includes('RealtimeAudioAnalyzerPackage')) {
        this.errors.push('Android config packageImportPath does not reference correct package class');
      } else {
        this.info.push('Android packageImportPath correctly configured');
      }
      
      if (!androidConfig.packageInstance) {
        this.errors.push('Android config missing packageInstance');
      } else if (!androidConfig.packageInstance.includes('RealtimeAudioAnalyzerPackage')) {
        this.errors.push('Android config packageInstance does not reference correct package class');
      } else {
        this.info.push('Android packageInstance correctly configured');
      }
      
      // Validate library name for CMake linking
      if (!androidConfig.libraryName) {
        this.warnings.push('Android config missing libraryName - may cause CMake linking issues');
      } else if (androidConfig.libraryName !== 'realtimeaudioanalyzer') {
        this.warnings.push(`Android config libraryName '${androidConfig.libraryName}' may not match CMake target`);
      } else {
        this.info.push('Android libraryName correctly configured');
      }
      
      // Validate architecture-specific configuration
      if (androidConfig.codegenConfig) {
        this.info.push('New Architecture codegen configuration found');
        
        const codegenConfig = androidConfig.codegenConfig;
        if (codegenConfig.name !== 'RealtimeAudioAnalyzerSpec') {
          this.errors.push(`Codegen config name '${codegenConfig.name}' does not match expected 'RealtimeAudioAnalyzerSpec'`);
        }
        
        if (codegenConfig.type !== 'modules') {
          this.errors.push(`Codegen config type '${codegenConfig.type}' should be 'modules' for TurboModules`);
        }
        
        if (codegenConfig.jsSrcsDir !== 'src') {
          this.warnings.push(`Codegen config jsSrcsDir '${codegenConfig.jsSrcsDir}' may not match project structure`);
        }
      } else {
        this.info.push('No codegen configuration found - Old Architecture mode');
      }
      
      // Validate CMake configuration
      if (androidConfig.cmakeListsPath) {
        const cmakePath = path.resolve(this.rootDir, androidConfig.cmakeListsPath);
        if (!fs.existsSync(cmakePath)) {
          this.errors.push(`CMake file not found at specified path: ${androidConfig.cmakeListsPath}`);
        } else {
          this.info.push('CMake configuration path validated');
        }
      }
      
      // Validate enhanced configuration fields
      if (androidConfig.sourceDir) {
        this.info.push(`Source directory configured: ${androidConfig.sourceDir}`);
      }
      
      if (androidConfig.packageName) {
        if (androidConfig.packageName !== 'com.realtimeaudio') {
          this.warnings.push(`Package name '${androidConfig.packageName}' may not match Android namespace`);
        } else {
          this.info.push('Package name correctly configured');
        }
      }
      
      // Validate native build configuration
      if (androidConfig.nativeBuild) {
        this.info.push('Native build configuration found');
        
        if (androidConfig.nativeBuild.cmake) {
          const cmakeConfig = androidConfig.nativeBuild.cmake;
          if (cmakeConfig.path) {
            const cmakePath = path.resolve(this.rootDir, cmakeConfig.path);
            if (!fs.existsSync(cmakePath)) {
              this.errors.push(`Native build CMake file not found: ${cmakeConfig.path}`);
            } else {
              this.info.push('Native build CMake path validated');
            }
          }
        }
      }
      
      console.log('✅ react-native.config.js validation complete');
      return true;
      
    } catch (error) {
      this.errors.push(`Could not validate react-native.config.js: ${error.message}`);
      return false;
    }
  }

  validatePackageJson() {
    console.log('=== Validating package.json ===');
    
    const packageJsonPath = path.join(this.rootDir, 'package.json');
    
    if (!fs.existsSync(packageJsonPath)) {
      this.errors.push('package.json not found');
      return false;
    }

    try {
      const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
      
      // Validate main entry point
      if (!packageJson.main) {
        this.warnings.push('package.json missing main entry point');
      } else {
        this.info.push(`Main entry point: ${packageJson.main}`);
      }
      
      // Validate React Native compatibility
      if (!packageJson.peerDependencies || !packageJson.peerDependencies['react-native']) {
        this.warnings.push('package.json missing react-native peer dependency');
      } else {
        this.info.push(`React Native peer dependency: ${packageJson.peerDependencies['react-native']}`);
      }
      
      // Validate codegen configuration
      if (packageJson.codegenConfig) {
        this.info.push('Codegen configuration found in package.json');
        
        const codegenConfig = packageJson.codegenConfig;
        if (codegenConfig.name !== 'RealtimeAudioAnalyzerSpec') {
          this.errors.push(`package.json codegenConfig name '${codegenConfig.name}' does not match expected 'RealtimeAudioAnalyzerSpec'`);
        } else {
          this.info.push('Codegen name correctly configured');
        }
        
        if (codegenConfig.type !== 'modules') {
          this.errors.push(`package.json codegenConfig type '${codegenConfig.type}' should be 'modules'`);
        } else {
          this.info.push('Codegen type correctly configured');
        }
        
        if (!codegenConfig.jsSrcsDir) {
          this.warnings.push('package.json codegenConfig missing jsSrcsDir');
        } else {
          this.info.push(`Codegen source directory: ${codegenConfig.jsSrcsDir}`);
        }
      } else {
        this.info.push('No codegen configuration found - Old Architecture mode');
      }
      
      console.log('✅ package.json validation complete');
      return true;
      
    } catch (error) {
      this.errors.push(`Could not validate package.json: ${error.message}`);
      return false;
    }
  }

  validateCMakeConfiguration() {
    console.log('=== Validating CMakeLists.txt ===');
    
    const cmakePath = path.join(this.rootDir, 'android', 'CMakeLists.txt');
    
    if (!fs.existsSync(cmakePath)) {
      this.errors.push('android/CMakeLists.txt not found');
      return false;
    }

    try {
      const cmakeContent = fs.readFileSync(cmakePath, 'utf8');
      
      // Validate essential CMake components
      if (!cmakeContent.includes('add_library(realtimeaudioanalyzer')) {
        this.errors.push('CMakeLists.txt missing add_library for realtimeaudioanalyzer');
      } else {
        this.info.push('CMake library target correctly defined');
      }
      
      if (!cmakeContent.includes('target_link_libraries')) {
        this.warnings.push('CMakeLists.txt missing target_link_libraries');
      } else {
        this.info.push('CMake target linking configured');
      }
      
      // Validate architecture detection
      if (!cmakeContent.includes('NEW_ARCH_ENABLED')) {
        this.warnings.push('CMakeLists.txt may not detect architecture properly');
      } else {
        this.info.push('Architecture detection found in CMakeLists.txt');
      }
      
      // Validate codegen support
      if (!cmakeContent.includes('CODEGEN')) {
        this.warnings.push('CMakeLists.txt may not support codegen integration');
      } else {
        this.info.push('Codegen integration support found');
      }
      
      // Validate autolinking integration
      if (!cmakeContent.includes('validate_autolinking_integration')) {
        this.warnings.push('CMakeLists.txt may not have autolinking validation');
      } else {
        this.info.push('Autolinking integration validation found');
      }
      
      // Validate conditional compilation
      if (!cmakeContent.includes('if(CODEGEN_AVAILABLE')) {
        this.warnings.push('CMakeLists.txt may not handle missing codegen gracefully');
      } else {
        this.info.push('Conditional codegen compilation configured');
      }
      
      console.log('✅ CMakeLists.txt validation complete');
      return true;
      
    } catch (error) {
      this.errors.push(`Could not validate CMakeLists.txt: ${error.message}`);
      return false;
    }
  }

  validateGradleConfiguration() {
    console.log('=== Validating android/build.gradle ===');
    
    const gradlePath = path.join(this.rootDir, 'android', 'build.gradle');
    
    if (!fs.existsSync(gradlePath)) {
      this.errors.push('android/build.gradle not found');
      return false;
    }

    try {
      const gradleContent = fs.readFileSync(gradlePath, 'utf8');
      
      // Validate React plugin
      if (!gradleContent.includes('com.facebook.react')) {
        this.errors.push('Gradle build missing React plugin');
      } else {
        this.info.push('React plugin configured');
      }
      
      // Validate architecture detection
      if (!gradleContent.includes('isNewArchitectureEnabled')) {
        this.warnings.push('Gradle build may not detect architecture properly');
      } else {
        this.info.push('Architecture detection found in Gradle build');
      }
      
      // Validate CMake integration
      if (!gradleContent.includes('externalNativeBuild')) {
        this.errors.push('Gradle build missing externalNativeBuild configuration');
      } else {
        this.info.push('CMake integration configured');
      }
      
      // Validate autolinking integration
      if (!gradleContent.includes('validateAutolinkingIntegration')) {
        this.warnings.push('Gradle build may not have autolinking validation');
      } else {
        this.info.push('Autolinking integration validation found');
      }
      
      // Validate React configuration
      if (!gradleContent.includes('react {')) {
        this.errors.push('Gradle build missing React configuration block');
      } else {
        this.info.push('React configuration block found');
        
        if (!gradleContent.includes('libraryName = "RealtimeAudioAnalyzerSpec"')) {
          this.warnings.push('React configuration may not have correct library name');
        } else {
          this.info.push('React library name correctly configured');
        }
        
        if (!gradleContent.includes('codegenJavaPackageName = "com.realtimeaudio"')) {
          this.warnings.push('React configuration may not have correct Java package name');
        } else {
          this.info.push('React Java package name correctly configured');
        }
      }
      
      console.log('✅ android/build.gradle validation complete');
      return true;
      
    } catch (error) {
      this.errors.push(`Could not validate android/build.gradle: ${error.message}`);
      return false;
    }
  }

  validateTurboModuleSpec() {
    console.log('=== Validating TurboModule Spec ===');
    
    const specPath = path.join(this.rootDir, 'src', 'NativeRealtimeAudioAnalyzer.ts');
    
    if (!fs.existsSync(specPath)) {
      this.warnings.push('TurboModule spec not found - Old Architecture mode');
      return true; // Not an error for Old Architecture
    }

    try {
      const specContent = fs.readFileSync(specPath, 'utf8');
      
      // Validate TurboModule interface
      if (!specContent.includes('TurboModule')) {
        this.errors.push('TurboModule spec does not extend TurboModule interface');
      } else {
        this.info.push('TurboModule interface correctly implemented');
      }
      
      // Validate spec export
      if (!specContent.includes('export default')) {
        this.errors.push('TurboModule spec missing default export');
      } else {
        this.info.push('TurboModule spec correctly exported');
      }
      
      // Validate TurboModuleRegistry usage
      if (!specContent.includes('TurboModuleRegistry')) {
        this.errors.push('TurboModule spec not using TurboModuleRegistry');
      } else {
        this.info.push('TurboModuleRegistry correctly used');
      }
      
      // Validate module name
      if (!specContent.includes('RealtimeAudioAnalyzer')) {
        this.warnings.push('TurboModule spec may not reference correct module name');
      } else {
        this.info.push('Module name correctly referenced');
      }
      
      console.log('✅ TurboModule spec validation complete');
      return true;
      
    } catch (error) {
      this.errors.push(`Could not validate TurboModule spec: ${error.message}`);
      return false;
    }
  }

  validateSourceStructure() {
    console.log('=== Validating Source Structure ===');
    
    // Validate Android source structure
    const androidSrcDir = path.join(this.rootDir, 'android', 'src', 'main');
    if (!fs.existsSync(androidSrcDir)) {
      this.errors.push('Android source directory not found');
    } else {
      this.info.push('Android source directory found');
      
      // Check Java/Kotlin sources
      const javaDir = path.join(androidSrcDir, 'java', 'com', 'realtimeaudio');
      if (!fs.existsSync(javaDir)) {
        this.errors.push('Android Java source directory not found');
      } else {
        const javaFiles = fs.readdirSync(javaDir).filter(f => f.endsWith('.java') || f.endsWith('.kt'));
        this.info.push(`Found ${javaFiles.length} Java/Kotlin files`);
        
        // Check for essential files
        const hasPackageFile = javaFiles.some(f => f.includes('Package'));
        const hasModuleFile = javaFiles.some(f => f.includes('Module'));
        
        if (!hasPackageFile) {
          this.warnings.push('No package file found in Android sources');
        }
        
        if (!hasModuleFile) {
          this.warnings.push('No module file found in Android sources');
        }
      }
      
      // Check C++ sources
      const cppDir = path.join(androidSrcDir, 'cpp');
      if (!fs.existsSync(cppDir)) {
        this.errors.push('Android C++ source directory not found');
      } else {
        const cppFiles = fs.readdirSync(cppDir).filter(f => f.endsWith('.cpp') || f.endsWith('.c'));
        this.info.push(`Found ${cppFiles.length} C++ files`);
      }
    }
    
    console.log('✅ Source structure validation complete');
    return true;
  }

  testArchitectureDetection() {
    console.log('=== Testing Architecture Detection ===');
    
    try {
      // Test with New Architecture enabled
      process.env.RCT_NEW_ARCH_ENABLED = '1';
      delete require.cache[require.resolve(path.join(this.rootDir, 'react-native.config.js'))];
      let config = require(path.join(this.rootDir, 'react-native.config.js'));
      
      const hasNewArchConfig = !!config.dependency?.platforms?.android?.codegenConfig;
      this.info.push(`New Architecture detection (RCT_NEW_ARCH_ENABLED=1): ${hasNewArchConfig ? 'ENABLED' : 'DISABLED'}`);
      
      // Test with New Architecture disabled
      process.env.RCT_NEW_ARCH_ENABLED = '0';
      delete require.cache[require.resolve(path.join(this.rootDir, 'react-native.config.js'))];
      config = require(path.join(this.rootDir, 'react-native.config.js'));
      
      const hasOldArchConfig = !config.dependency?.platforms?.android?.codegenConfig;
      this.info.push(`Old Architecture detection (RCT_NEW_ARCH_ENABLED=0): ${hasOldArchConfig ? 'ENABLED' : 'DISABLED'}`);
      
      // Clean up environment
      delete process.env.RCT_NEW_ARCH_ENABLED;
      
      console.log('✅ Architecture detection test complete');
      return true;
      
    } catch (error) {
      this.errors.push(`Architecture detection test failed: ${error.message}`);
      return false;
    }
  }

  generateReport() {
    console.log('\n=== Autolinking Integration Validation Report ===\n');
    
    if (this.errors.length > 0) {
      console.log('❌ ERRORS:');
      this.errors.forEach((error, index) => {
        console.log(`  ${index + 1}. ${error}`);
      });
      console.log('');
    }
    
    if (this.warnings.length > 0) {
      console.log('⚠️  WARNINGS:');
      this.warnings.forEach((warning, index) => {
        console.log(`  ${index + 1}. ${warning}`);
      });
      console.log('');
    }
    
    if (this.info.length > 0) {
      console.log('ℹ️  INFO:');
      this.info.forEach((info, index) => {
        console.log(`  ${index + 1}. ${info}`);
      });
      console.log('');
    }
    
    const totalIssues = this.errors.length + this.warnings.length;
    if (totalIssues === 0) {
      console.log('✅ All autolinking integration validations passed!');
      console.log('The module is properly configured for React Native autolinking.');
    } else {
      console.log(`📊 Summary: ${this.errors.length} errors, ${this.warnings.length} warnings`);
      
      if (this.errors.length > 0) {
        console.log('\n🔧 Recommended Actions:');
        console.log('1. Fix all errors listed above');
        console.log('2. Review autolinking configuration in react-native.config.js');
        console.log('3. Ensure package.json has correct codegen configuration');
        console.log('4. Validate CMakeLists.txt and Gradle build configuration');
        console.log('5. Run this validation again after making changes');
      }
    }
    
    console.log('\n================================================\n');
    
    return this.errors.length === 0;
  }

  run() {
    console.log('Starting autolinking integration validation...\n');
    
    const validations = [
      () => this.validateReactNativeConfig(),
      () => this.validatePackageJson(),
      () => this.validateCMakeConfiguration(),
      () => this.validateGradleConfiguration(),
      () => this.validateTurboModuleSpec(),
      () => this.validateSourceStructure(),
      () => this.testArchitectureDetection(),
    ];
    
    let allPassed = true;
    for (const validation of validations) {
      try {
        const result = validation();
        if (!result) {
          allPassed = false;
        }
      } catch (error) {
        this.errors.push(`Validation failed: ${error.message}`);
        allPassed = false;
      }
    }
    
    const success = this.generateReport();
    return success;
  }
}

// Run validation if called directly
if (require.main === module) {
  const validator = new AutolinkingValidator();
  const success = validator.run();
  process.exit(success ? 0 : 1);
}

module.exports = { AutolinkingValidator };