#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

/**
 * Build Setup Validation Script
 * Validates the Android build configuration for React Native realtime audio analysis module
 * Provides comprehensive diagnostics and actionable error resolution guidance
 */

class BuildValidator {
  constructor() {
    this.errors = [];
    this.warnings = [];
    this.info = [];
    this.suggestions = [];
    this.diagnostics = {
      architecture: null,
      codegenStatus: null,
      buildSystemStatus: null,
      environmentStatus: null
    };
  }

  /**
   * Add an error with actionable resolution guidance
   */
  addError(message, suggestion = null, component = null) {
    this.errors.push({
      message,
      suggestion,
      component,
      severity: 'error'
    });
  }

  /**
   * Add a warning with optional guidance
   */
  addWarning(message, suggestion = null, component = null) {
    this.warnings.push({
      message,
      suggestion,
      component,
      severity: 'warning'
    });
  }

  /**
   * Add informational message
   */
  addInfo(message, component = null) {
    this.info.push({
      message,
      component
    });
  }

  /**
   * Add actionable suggestion
   */
  addSuggestion(message, action = null) {
    this.suggestions.push({
      message,
      action
    });
  }

  /**
   * Validate codegen setup with comprehensive diagnostics
   */
  validateCodegenSetup() {
    const packageJsonPath = path.join(__dirname, '../package.json');
    
    if (!fs.existsSync(packageJsonPath)) {
      this.addError(
        'package.json not found',
        'Ensure you are running this script from the correct directory and package.json exists',
        'package.json'
      );
      return false;
    }

    try {
      const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
      
      // Check codegen configuration
      if (!packageJson.codegenConfig) {
        this.addWarning(
          'No codegenConfig found in package.json - Old Architecture assumed',
          'If you want to use New Architecture, add codegenConfig to package.json',
          'codegen'
        );
        this.diagnostics.codegenStatus = 'old_architecture';
        this.diagnostics.architecture = 'old';
        return true; // Not an error for Old Architecture
      }
      
      const { name, type, jsSrcsDir } = packageJson.codegenConfig;
      
      if (name !== 'RealtimeAudioAnalyzerSpec') {
        this.addError(
          `Incorrect codegen name: ${name}, expected: RealtimeAudioAnalyzerSpec`,
          'Update codegenConfig.name to "RealtimeAudioAnalyzerSpec" in package.json',
          'codegen'
        );
      }
      
      if (type !== 'modules') {
        this.addError(
          `Incorrect codegen type: ${type}, expected: modules`,
          'Update codegenConfig.type to "modules" in package.json',
          'codegen'
        );
      }
      
      if (!jsSrcsDir) {
        this.addError(
          'Codegen jsSrcsDir not specified',
          'Add codegenConfig.jsSrcsDir (typically "src") to package.json',
          'codegen'
        );
      }
      
      // Check if TurboModule spec exists
      const specPath = path.join(__dirname, '../src/NativeRealtimeAudioAnalyzer.ts');
      if (!fs.existsSync(specPath)) {
        this.addError(
          'TurboModule spec file not found: src/NativeRealtimeAudioAnalyzer.ts',
          'Create the TurboModule specification file or disable New Architecture',
          'turbomodule'
        );
      } else {
        this.addInfo('TurboModule spec file found', 'turbomodule');
        
        // Validate TurboModule spec content
        try {
          const specContent = fs.readFileSync(specPath, 'utf8');
          if (!specContent.includes('TurboModule')) {
            this.addWarning(
              'TurboModule spec may not be properly configured',
              'Ensure the spec file exports a proper TurboModule interface',
              'turbomodule'
            );
          }
        } catch (error) {
          this.addWarning(
            `Could not validate TurboModule spec content: ${error.message}`,
            'Check file permissions and content',
            'turbomodule'
          );
        }
      }
      
      this.addInfo(`Codegen configuration: ${name} (${type})`, 'codegen');
      this.diagnostics.codegenStatus = 'new_architecture';
      this.diagnostics.architecture = 'new';
      
    } catch (error) {
      this.addError(
        `Could not parse package.json: ${error.message}`,
        'Fix JSON syntax errors in package.json',
        'package.json'
      );
      return false;
    }
    
    return this.errors.filter(e => e.component === 'codegen' || e.component === 'turbomodule').length === 0;
  }
  /**
   * Validate Gradle setup with detailed diagnostics
   */
  validateGradleSetup() {
    const buildGradlePath = path.join(__dirname, '../android/build.gradle');
    
    if (!fs.existsSync(buildGradlePath)) {
      this.addError(
        'Android build.gradle not found',
        'Ensure the android/build.gradle file exists and is properly configured',
        'gradle'
      );
      return false;
    }
    
    try {
      const content = fs.readFileSync(buildGradlePath, 'utf8');
      
      // Check for React plugin
      if (!content.includes('com.facebook.react')) {
        this.addError(
          'Missing React plugin in android/build.gradle',
          'Add "apply plugin: \'com.facebook.react\'" to android/build.gradle',
          'gradle'
        );
      } else {
        this.addInfo('React plugin found in build.gradle', 'gradle');
      }
      
      // Check for architecture detection functions
      if (!content.includes('isNewArchitectureEnabled')) {
        this.addWarning(
          'Architecture detection functions not found in build.gradle',
          'Add architecture detection functions to properly handle Old/New Architecture builds',
          'gradle'
        );
        this.addSuggestion(
          'Add architecture detection to build.gradle',
          'def isNewArchitectureEnabled() { return project.hasProperty("newArchEnabled") && project.newArchEnabled == "true" }'
        );
      } else {
        this.addInfo('Architecture detection functions found', 'gradle');
      }
      
      // Check for codegen task dependency handling
      if (!content.includes('generateCodegenArtifactsFromSchema')) {
        this.addWarning(
          'No codegen task dependency found - may cause build order issues',
          'Add proper task dependencies to ensure codegen runs before CMake configuration',
          'gradle'
        );
        this.addSuggestion(
          'Add codegen task dependencies',
          'Configure afterEvaluate block to set up proper task dependencies'
        );
      } else {
        this.addInfo('Codegen task dependency handling found', 'gradle');
      }
      
      // Check for build validation
      if (!content.includes('validateBuildEnvironment')) {
        this.addWarning(
          'Build validation functions not found',
          'Add build environment validation to catch issues early',
          'gradle'
        );
      } else {
        this.addInfo('Build validation functions found', 'gradle');
      }

      // Check for proper error handling
      if (!content.includes('onlyIf') && content.includes('generateCodegenArtifactsFromSchema')) {
        this.addWarning(
          'Codegen task may not have proper conditional execution',
          'Add onlyIf conditions to codegen tasks to prevent unnecessary execution',
          'gradle'
        );
      }

      // Check for directory creation fallbacks
      if (!content.includes('mkdirs') && content.includes('codegen')) {
        this.addWarning(
          'Missing directory creation fallbacks for codegen',
          'Add directory creation logic to handle missing codegen directories',
          'gradle'
        );
      }
      
    } catch (error) {
      this.addError(
        `Could not read build.gradle: ${error.message}`,
        'Check file permissions and ensure build.gradle is readable',
        'gradle'
      );
      return false;
    }
    
    this.diagnostics.buildSystemStatus = 'gradle_configured';
    return this.errors.filter(e => e.component === 'gradle').length === 0;
  }

  /**
   * Validate CMake setup with comprehensive diagnostics
   */
  validateCMakeSetup() {
    const cmakePath = path.join(__dirname, '../android/CMakeLists.txt');
    
    if (!fs.existsSync(cmakePath)) {
      this.addError(
        'CMakeLists.txt not found',
        'Create android/CMakeLists.txt with proper configuration for the native module',
        'cmake'
      );
      return false;
    }
    
    try {
      const content = fs.readFileSync(cmakePath, 'utf8');
      
      // Check for conditional codegen handling
      if (!content.includes('CODEGEN_AVAILABLE') && !content.includes('EXISTS')) {
        this.addWarning(
          'CMakeLists.txt may not handle missing codegen gracefully',
          'Add conditional logic to check for codegen directory existence before using it',
          'cmake'
        );
        this.addSuggestion(
          'Add codegen directory validation',
          'Use if(EXISTS "${CODEGEN_JNI_DIR}") to conditionally include codegen files'
        );
      } else {
        this.addInfo('Conditional codegen handling found in CMakeLists.txt', 'cmake');
      }
      
      // Check for New Architecture support
      if (!content.includes('NEW_ARCH_ENABLED')) {
        this.addWarning(
          'CMakeLists.txt may not support New Architecture detection',
          'Add NEW_ARCH_ENABLED variable to conditionally compile for New Architecture',
          'cmake'
        );
        this.addSuggestion(
          'Add New Architecture detection',
          'Set NEW_ARCH_ENABLED variable based on environment or build properties'
        );
      } else {
        this.addInfo('New Architecture support found in CMakeLists.txt', 'cmake');
      }

      // Check for proper target creation
      if (!content.includes('add_library')) {
        this.addError(
          'No library target found in CMakeLists.txt',
          'Add add_library() command to create the native library target',
          'cmake'
        );
      } else {
        this.addInfo('Library target found in CMakeLists.txt', 'cmake');
      }

      // Check for source file inclusion
      if (!content.includes('.cpp') && !content.includes('.c')) {
        this.addWarning(
          'No source files specified in CMakeLists.txt',
          'Add source files to the library target',
          'cmake'
        );
      }

      // Check for proper linking
      if (!content.includes('target_link_libraries')) {
        this.addWarning(
          'No library linking found in CMakeLists.txt',
          'Add target_link_libraries() to link required libraries',
          'cmake'
        );
      }

      // Check for include directories
      if (!content.includes('target_include_directories')) {
        this.addWarning(
          'No include directories specified in CMakeLists.txt',
          'Add target_include_directories() to specify header file locations',
          'cmake'
        );
      }

      // Check for conditional compilation definitions
      if (!content.includes('target_compile_definitions')) {
        this.addWarning(
          'No compile definitions found in CMakeLists.txt',
          'Add target_compile_definitions() for conditional compilation flags',
          'cmake'
        );
      }
      
    } catch (error) {
      this.addError(
        `Could not read CMakeLists.txt: ${error.message}`,
        'Check file permissions and ensure CMakeLists.txt is readable',
        'cmake'
      );
      return false;
    }
    
    return this.errors.filter(e => e.component === 'cmake').length === 0;
  }
  /**
   * Validate React Native config with detailed diagnostics
   */
  validateReactNativeConfig() {
    const configPath = path.join(__dirname, '../react-native.config.js');
    
    if (!fs.existsSync(configPath)) {
      this.addError(
        'react-native.config.js not found',
        'Create react-native.config.js with proper autolinking configuration',
        'autolinking'
      );
      this.addSuggestion(
        'Create autolinking configuration',
        'Add react-native.config.js with dependency.platforms.android configuration'
      );
      return false;
    }
    
    try {
      // Read and basic validation of the config file
      const content = fs.readFileSync(configPath, 'utf8');
      
      // Check for architecture detection
      if (!content.includes('isNewArchEnabled')) {
        this.addWarning(
          'Architecture detection not found in react-native.config.js',
          'Add architecture detection to provide different configurations for Old/New Architecture',
          'autolinking'
        );
        this.addSuggestion(
          'Add architecture detection to autolinking config',
          'Implement isNewArchEnabled() function to detect architecture'
        );
      } else {
        this.addInfo('Architecture detection found in autolinking config', 'autolinking');
      }
      
      // Check for package import path
      if (!content.includes('RealtimeAudioAnalyzerPackage')) {
        this.addError(
          'Package import path not found in autolinking config',
          'Add packageImportPath with correct package class name',
          'autolinking'
        );
        this.addSuggestion(
          'Add package import configuration',
          'Set packageImportPath to "import com.realtimeaudio.RealtimeAudioAnalyzerPackage;"'
        );
      } else {
        this.addInfo('Package import configuration found', 'autolinking');
      }

      // Check for dependency configuration
      if (!content.includes('dependency')) {
        this.addError(
          'Dependency configuration not found in react-native.config.js',
          'Add dependency configuration with platforms.android settings',
          'autolinking'
        );
      } else {
        this.addInfo('Dependency configuration found', 'autolinking');
      }

      // Check for platforms configuration
      if (!content.includes('platforms')) {
        this.addError(
          'Platforms configuration not found in react-native.config.js',
          'Add platforms.android configuration for autolinking',
          'autolinking'
        );
      }

      // Check for Android-specific configuration
      if (!content.includes('android')) {
        this.addError(
          'Android platform configuration not found',
          'Add android platform configuration in react-native.config.js',
          'autolinking'
        );
      }

      // Check for codegen configuration (New Architecture)
      if (this.diagnostics.architecture === 'new' && !content.includes('codegenConfig')) {
        this.addWarning(
          'Codegen configuration not found in autolinking config',
          'Add codegenConfig for New Architecture support in autolinking',
          'autolinking'
        );
      }
      
    } catch (error) {
      this.addError(
        `Could not read react-native.config.js: ${error.message}`,
        'Check file permissions and ensure react-native.config.js is readable',
        'autolinking'
      );
      return false;
    }
    
    return this.errors.filter(e => e.component === 'autolinking').length === 0;
  }

  /**
   * Validate environment with comprehensive diagnostics
   */
  validateEnvironment() {
    // Check Node.js version
    const nodeVersion = process.version;
    this.addInfo(`Node.js version: ${nodeVersion}`, 'environment');
    
    // Validate Node.js version compatibility
    const nodeMajor = parseInt(nodeVersion.slice(1).split('.')[0]);
    if (nodeMajor < 14) {
      this.addError(
        `Node.js version ${nodeVersion} is too old`,
        'Upgrade to Node.js 14 or higher for React Native compatibility',
        'environment'
      );
    } else if (nodeMajor < 16) {
      this.addWarning(
        `Node.js version ${nodeVersion} is getting old`,
        'Consider upgrading to Node.js 16+ for better performance and security',
        'environment'
      );
    }
    
    // Check for React Native installation
    const rnPath = path.join(__dirname, '../node_modules/react-native/package.json');
    if (fs.existsSync(rnPath)) {
      try {
        const rnPackage = JSON.parse(fs.readFileSync(rnPath, 'utf8'));
        this.addInfo(`React Native version: ${rnPackage.version}`, 'environment');
        
        // Check version compatibility
        const versionParts = rnPackage.version.split('.');
        const major = parseInt(versionParts[0]);
        const minor = parseInt(versionParts[1]);
        
        if (major === 0 && minor < 60) {
          this.addError(
            `React Native ${rnPackage.version} does not support autolinking`,
            'Upgrade to React Native 0.60+ for autolinking support',
            'environment'
          );
        }
        
        if (major === 0 && minor < 68) {
          this.addWarning(
            `React Native ${rnPackage.version} does not support New Architecture`,
            'Upgrade to React Native 0.68+ for New Architecture support',
            'environment'
          );
        }

        if (major === 0 && minor >= 68) {
          this.addInfo('React Native version supports New Architecture', 'environment');
        }
        
      } catch (error) {
        this.addWarning(
          `Could not parse React Native package.json: ${error.message}`,
          'Check React Native installation integrity',
          'environment'
        );
      }
    } else {
      this.addError(
        'React Native not found in node_modules',
        'Install React Native: npm install react-native',
        'environment'
      );
    }
    
    // Check environment variables
    const newArchEnv = process.env.RCT_NEW_ARCH_ENABLED;
    if (newArchEnv) {
      this.addInfo(`Environment variable RCT_NEW_ARCH_ENABLED: ${newArchEnv}`, 'environment');
      if (newArchEnv === '1' || newArchEnv === 'true') {
        this.diagnostics.architecture = 'new';
      }
    }

    // Check for Android SDK
    const androidHome = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
    if (!androidHome) {
      this.addWarning(
        'ANDROID_HOME or ANDROID_SDK_ROOT environment variable not set',
        'Set ANDROID_HOME to your Android SDK path for proper Android builds',
        'environment'
      );
    } else {
      this.addInfo(`Android SDK path: ${androidHome}`, 'environment');
      
      // Check if Android SDK path exists
      if (!fs.existsSync(androidHome)) {
        this.addError(
          `Android SDK path does not exist: ${androidHome}`,
          'Install Android SDK or update ANDROID_HOME environment variable',
          'environment'
        );
      }
    }

    // Check for Java
    try {
      const { execSync } = require('child_process');
      const javaVersion = execSync('java -version 2>&1', { 
        encoding: 'utf8',
        timeout: 5000 // 5 second timeout
      });
      const versionMatch = javaVersion.match(/version "([^"]+)"/);
      if (versionMatch) {
        this.addInfo(`Java version: ${versionMatch[1]}`, 'environment');
      }
    } catch (error) {
      this.addWarning(
        'Java not found or not accessible',
        'Install Java JDK 11+ for Android development',
        'environment'
      );
    }

    // Check for Gradle wrapper
    const gradlewPath = path.join(__dirname, '../android/gradlew');
    if (fs.existsSync(gradlewPath)) {
      this.addInfo('Gradle wrapper found', 'environment');
    } else {
      this.addWarning(
        'Gradle wrapper not found',
        'Ensure android/gradlew exists for consistent builds',
        'environment'
      );
    }
    
    this.diagnostics.environmentStatus = 'validated';
    return this.errors.filter(e => e.component === 'environment').length === 0;
  }
  /**
   * Generate comprehensive diagnostic report with actionable guidance
   */
  generateReport() {
    console.log('=== Build Setup Validation Report ===\n');
    
    // Architecture and build system status
    this.generateDiagnosticsSummary();
    
    if (this.info.length > 0) {
      console.log('ℹ️  INFORMATION:');
      this.info.forEach(info => {
        const component = info.component ? `[${info.component}] ` : '';
        console.log(`  - ${component}${info.message}`);
      });
      console.log('');
    }
    
    if (this.warnings.length > 0) {
      console.log('⚠️  WARNINGS:');
      this.warnings.forEach(warning => {
        const component = warning.component ? `[${warning.component}] ` : '';
        console.log(`  - ${component}${warning.message}`);
        if (warning.suggestion) {
          console.log(`    💡 Suggestion: ${warning.suggestion}`);
        }
      });
      console.log('');
    }
    
    if (this.errors.length > 0) {
      console.log('❌ ERRORS:');
      this.errors.forEach(error => {
        const component = error.component ? `[${error.component}] ` : '';
        console.log(`  - ${component}${error.message}`);
        if (error.suggestion) {
          console.log(`    🔧 Fix: ${error.suggestion}`);
        }
      });
      console.log('');
    }

    if (this.suggestions.length > 0) {
      console.log('💡 ACTIONABLE SUGGESTIONS:');
      this.suggestions.forEach((suggestion, index) => {
        console.log(`  ${index + 1}. ${suggestion.message}`);
        if (suggestion.action) {
          console.log(`     Action: ${suggestion.action}`);
        }
      });
      console.log('');
    }

    // Generate resolution guidance
    this.generateResolutionGuidance();
    
    // Final status
    if (this.errors.length === 0 && this.warnings.length === 0) {
      console.log('✅ All validations passed! Your build setup is ready.');
    } else if (this.errors.length === 0) {
      console.log('✅ No critical errors found. Warnings should be reviewed but do not prevent building.');
    } else {
      console.log('❌ Critical errors found. Please fix the errors above before building the project.');
    }
    
    console.log('=====================================');
    
    return this.errors.length === 0;
  }

  /**
   * Generate diagnostics summary
   */
  generateDiagnosticsSummary() {
    console.log('📊 BUILD SYSTEM DIAGNOSTICS:');
    
    const architecture = this.diagnostics.architecture || 'unknown';
    const codegenStatus = this.diagnostics.codegenStatus || 'unknown';
    const buildSystemStatus = this.diagnostics.buildSystemStatus || 'unknown';
    const environmentStatus = this.diagnostics.environmentStatus || 'unknown';
    
    console.log(`  Architecture: ${architecture.toUpperCase()}`);
    console.log(`  Codegen Status: ${codegenStatus.replace('_', ' ').toUpperCase()}`);
    console.log(`  Build System: ${buildSystemStatus.replace('_', ' ').toUpperCase()}`);
    console.log(`  Environment: ${environmentStatus.toUpperCase()}`);
    console.log('');
  }

  /**
   * Generate specific resolution guidance based on detected issues
   */
  generateResolutionGuidance() {
    const hasCodegenErrors = this.errors.some(e => e.component === 'codegen' || e.component === 'turbomodule');
    const hasGradleErrors = this.errors.some(e => e.component === 'gradle');
    const hasCMakeErrors = this.errors.some(e => e.component === 'cmake');
    const hasAutolinkingErrors = this.errors.some(e => e.component === 'autolinking');
    const hasEnvironmentErrors = this.errors.some(e => e.component === 'environment');

    if (this.errors.length > 0) {
      console.log('🔧 RESOLUTION GUIDANCE:');
      
      if (hasEnvironmentErrors) {
        console.log('  1. Fix Environment Issues First:');
        console.log('     - Install required tools (Node.js, Java, Android SDK)');
        console.log('     - Set proper environment variables');
        console.log('     - Verify tool versions and compatibility');
        console.log('');
      }

      if (hasCodegenErrors) {
        console.log('  2. Fix Codegen Configuration:');
        console.log('     - Update package.json codegenConfig section');
        console.log('     - Ensure TurboModule spec file exists and is valid');
        console.log('     - Consider switching to Old Architecture if New Architecture is not needed');
        console.log('');
      }

      if (hasAutolinkingErrors) {
        console.log('  3. Fix Autolinking Configuration:');
        console.log('     - Create or update react-native.config.js');
        console.log('     - Add proper dependency and platform configurations');
        console.log('     - Ensure package import paths are correct');
        console.log('');
      }

      if (hasGradleErrors) {
        console.log('  4. Fix Gradle Build Configuration:');
        console.log('     - Add React plugin to android/build.gradle');
        console.log('     - Implement architecture detection functions');
        console.log('     - Set up proper task dependencies for codegen');
        console.log('');
      }

      if (hasCMakeErrors) {
        console.log('  5. Fix CMake Configuration:');
        console.log('     - Create or update android/CMakeLists.txt');
        console.log('     - Add conditional logic for codegen handling');
        console.log('     - Ensure proper library targets and linking');
        console.log('');
      }

      console.log('  📚 For detailed implementation examples, refer to the design document.');
      console.log('  🔄 Run this validation script again after making changes.');
      console.log('');
    }
  }

  /**
   * Run all validations with comprehensive diagnostics
   */
  runAllValidations() {
    console.log('Running comprehensive build setup validation...\n');
    
    // Run validations in logical order
    const validationResults = {
      environment: this.validateEnvironment(),
      codegen: this.validateCodegenSetup(),
      autolinking: this.validateReactNativeConfig(),
      gradle: this.validateGradleSetup(),
      cmake: this.validateCMakeSetup()
    };

    // Additional cross-component validations
    this.validateCrossComponentCompatibility();
    
    const success = this.generateReport();
    
    // Provide next steps
    this.generateNextSteps(validationResults);
    
    return success;
  }

  /**
   * Validate compatibility between components
   */
  validateCrossComponentCompatibility() {
    // Check architecture consistency
    if (this.diagnostics.architecture === 'new') {
      const hasCodegenConfig = this.info.some(i => i.message.includes('Codegen configuration'));
      const hasTurboModuleSpec = this.info.some(i => i.message.includes('TurboModule spec file found'));
      
      if (!hasCodegenConfig || !hasTurboModuleSpec) {
        this.addWarning(
          'New Architecture detected but codegen setup incomplete',
          'Ensure both package.json codegenConfig and TurboModule spec are properly configured',
          'compatibility'
        );
      }
    }

    // Check build system consistency
    const hasGradleArchDetection = this.info.some(i => i.message.includes('Architecture detection functions found'));
    const hasCMakeArchSupport = this.info.some(i => i.message.includes('New Architecture support found'));
    
    if (hasGradleArchDetection && !hasCMakeArchSupport) {
      this.addWarning(
        'Gradle has architecture detection but CMake lacks New Architecture support',
        'Add NEW_ARCH_ENABLED support to CMakeLists.txt for consistency',
        'compatibility'
      );
    }

    // Check autolinking and build system alignment
    const hasAutolinkingArchDetection = this.info.some(i => i.message.includes('Architecture detection found in autolinking'));
    if (hasGradleArchDetection && !hasAutolinkingArchDetection) {
      this.addWarning(
        'Build system has architecture detection but autolinking config does not',
        'Add architecture detection to react-native.config.js for consistency',
        'compatibility'
      );
    }
  }

  /**
   * Generate next steps based on validation results
   */
  generateNextSteps(validationResults) {
    console.log('🚀 NEXT STEPS:');
    
    if (this.errors.length === 0) {
      console.log('  1. ✅ Your build setup validation passed!');
      console.log('  2. 🔨 You can now build the Android project:');
      console.log('     cd android && ./gradlew assembleDebug');
      console.log('  3. 🧪 Run tests to verify functionality:');
      console.log('     npm test');
      
      if (this.warnings.length > 0) {
        console.log('  4. 🔧 Consider addressing warnings for optimal setup');
      }
    } else {
      console.log('  1. 🔧 Fix the errors listed above');
      console.log('  2. 🔄 Run this validation script again:');
      console.log('     node scripts/validate-build-setup.js');
      console.log('  3. 📚 Refer to the design document for detailed implementation guidance');
    }
    
    console.log('');
  }

  /**
   * Export validation results for programmatic use
   */
  getValidationResults() {
    return {
      success: this.errors.length === 0,
      errors: this.errors,
      warnings: this.warnings,
      info: this.info,
      suggestions: this.suggestions,
      diagnostics: this.diagnostics
    };
  }
}

// Export for use in other scripts
module.exports = { BuildValidator };

// Run validation if called directly
if (require.main === module) {
  const validator = new BuildValidator();
  const success = validator.runAllValidations();
  
  // Exit with appropriate code
  process.exit(success ? 0 : 1);
}