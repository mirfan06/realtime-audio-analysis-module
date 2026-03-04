#!/usr/bin/env node

/**
 * Build Diagnostics Utility
 * Provides specific diagnostic functions for common Android build issues
 */

const fs = require('fs');
const path = require('path');

class BuildDiagnostics {
  constructor() {
    this.commonIssues = new Map();
    this.initializeCommonIssues();
  }

  /**
   * Initialize database of common build issues and their solutions
   */
  initializeCommonIssues() {
    this.commonIssues.set('CODEGEN_DIR_NOT_FOUND', {
      title: 'Codegen Directory Not Found',
      description: 'CMake cannot find the codegen directory, typically caused by missing New Architecture setup',
      symptoms: [
        'CMake error: "which is not an existing directory"',
        'Build fails during CMake configuration',
        'References to codegen/jni directory fail'
      ],
      solutions: [
        'Run React Native codegen: npx react-native codegen',
        'Ensure New Architecture is properly enabled in gradle.properties',
        'Add conditional directory checks in CMakeLists.txt',
        'Verify TurboModule spec file exists and is valid'
      ],
      prevention: [
        'Add proper task dependencies in build.gradle',
        'Implement conditional codegen handling in CMake',
        'Use architecture detection in build scripts'
      ]
    });

    this.commonIssues.set('GRADLE_TASK_ORDER', {
      title: 'Gradle Task Execution Order Issues',
      description: 'Codegen tasks are not running before CMake configuration',
      symptoms: [
        'CMake runs before codegen generation',
        'Missing generated files during build',
        'Inconsistent build results'
      ],
      solutions: [
        'Add afterEvaluate block to configure task dependencies',
        'Ensure codegen tasks depend on preBuild',
        'Configure CMake tasks to depend on codegen tasks'
      ],
      prevention: [
        'Use proper Gradle task dependency configuration',
        'Implement build order validation',
        'Add task execution logging for debugging'
      ]
    });

    this.commonIssues.set('AUTOLINKING_CONFIG', {
      title: 'Autolinking Configuration Issues',
      description: 'React Native autolinking is not properly configured for the module',
      symptoms: [
        'Module not found during linking',
        'CMake includes not generated',
        'Package import errors'
      ],
      solutions: [
        'Create or update react-native.config.js',
        'Add proper dependency configuration',
        'Specify correct package import paths',
        'Add architecture-specific configuration'
      ],
      prevention: [
        'Validate autolinking configuration regularly',
        'Test with both Old and New Architecture',
        'Use consistent naming conventions'
      ]
    });

    this.commonIssues.set('ARCHITECTURE_MISMATCH', {
      title: 'Architecture Detection Mismatch',
      description: 'Build system components have inconsistent architecture detection',
      symptoms: [
        'New Architecture enabled but Old Architecture built',
        'Missing TurboModule integration',
        'Inconsistent build outputs'
      ],
      solutions: [
        'Synchronize architecture detection across all build files',
        'Use consistent environment variable checking',
        'Validate architecture settings in all components'
      ],
      prevention: [
        'Use centralized architecture detection',
        'Implement cross-component validation',
        'Test both architecture modes regularly'
      ]
    });

    this.commonIssues.set('MISSING_DEPENDENCIES', {
      title: 'Missing Build Dependencies',
      description: 'Required tools or libraries are not installed or configured',
      symptoms: [
        'Command not found errors',
        'Missing SDK or NDK',
        'Java version incompatibility'
      ],
      solutions: [
        'Install Android SDK and NDK',
        'Set ANDROID_HOME environment variable',
        'Install compatible Java JDK version',
        'Update Node.js to supported version'
      ],
      prevention: [
        'Document required dependencies clearly',
        'Implement environment validation',
        'Use consistent development environments'
      ]
    });
  }

  /**
   * Diagnose specific error message and provide guidance
   */
  diagnoseError(errorMessage) {
    const diagnosis = {
      issue: null,
      confidence: 0,
      recommendations: []
    };

    const lowerMessage = errorMessage.toLowerCase();

    // Check for codegen directory issues
    if ((lowerMessage.includes('codegen') && lowerMessage.includes('not') && lowerMessage.includes('directory')) ||
        (lowerMessage.includes('codegen') && lowerMessage.includes('exist')) ||
        lowerMessage.includes('codegen/jni')) {
      diagnosis.issue = this.commonIssues.get('CODEGEN_DIR_NOT_FOUND');
      diagnosis.confidence = 0.95;
    }
    // Check for Gradle task order issues
    else if (lowerMessage.includes('generatecodegenartifactsfromschema') || 
             (lowerMessage.includes('task') && lowerMessage.includes('not found')) ||
             lowerMessage.includes('task execution order')) {
      diagnosis.issue = this.commonIssues.get('GRADLE_TASK_ORDER');
      diagnosis.confidence = 0.85;
    }
    // Check for autolinking issues
    else if (lowerMessage.includes('autolinking') || 
             lowerMessage.includes('react-native.config') ||
             lowerMessage.includes('packageimportpath') ||
             lowerMessage.includes('module not found')) {
      diagnosis.issue = this.commonIssues.get('AUTOLINKING_CONFIG');
      diagnosis.confidence = 0.90;
    }
    // Check for architecture mismatch
    else if (lowerMessage.includes('turbomodule') || 
             lowerMessage.includes('new architecture') ||
             lowerMessage.includes('newarchenabled') ||
             lowerMessage.includes('architecture mismatch')) {
      diagnosis.issue = this.commonIssues.get('ARCHITECTURE_MISMATCH');
      diagnosis.confidence = 0.80;
    }
    // Check for missing dependencies
    else if (lowerMessage.includes('command not found') ||
             lowerMessage.includes('android_home') ||
             lowerMessage.includes('java') ||
             lowerMessage.includes('sdk') ||
             lowerMessage.includes('missing') && lowerMessage.includes('dependencies')) {
      diagnosis.issue = this.commonIssues.get('MISSING_DEPENDENCIES');
      diagnosis.confidence = 0.85;
    }

    return diagnosis;
  }

  /**
   * Generate detailed error report with solutions
   */
  generateErrorReport(errorMessage) {
    const diagnosis = this.diagnoseError(errorMessage);
    
    console.log('=== BUILD ERROR DIAGNOSIS ===\n');
    console.log(`Error Message: ${errorMessage}\n`);
    
    if (diagnosis.issue) {
      const issue = diagnosis.issue;
      console.log(`🔍 IDENTIFIED ISSUE: ${issue.title}`);
      console.log(`📝 Description: ${issue.description}`);
      console.log(`🎯 Confidence: ${Math.round(diagnosis.confidence * 100)}%\n`);
      
      console.log('🔍 SYMPTOMS:');
      issue.symptoms.forEach(symptom => console.log(`  - ${symptom}`));
      console.log('');
      
      console.log('🔧 SOLUTIONS:');
      issue.solutions.forEach((solution, index) => {
        console.log(`  ${index + 1}. ${solution}`);
      });
      console.log('');
      
      console.log('🛡️  PREVENTION:');
      issue.prevention.forEach(prevention => console.log(`  - ${prevention}`));
      console.log('');
    } else {
      console.log('❓ Could not identify specific issue from error message.');
      console.log('💡 Try running the build validation script for comprehensive diagnostics:');
      console.log('   node scripts/validate-build-setup.js');
      console.log('');
    }
    
    console.log('📚 For more help, refer to the design document or run validation script.');
    console.log('===============================');
  }

  /**
   * Analyze build log file for common issues
   */
  analyzeBuildLog(logFilePath) {
    if (!fs.existsSync(logFilePath)) {
      console.error(`Build log file not found: ${logFilePath}`);
      return;
    }

    try {
      const logContent = fs.readFileSync(logFilePath, 'utf8');
      const lines = logContent.split('\n');
      const issues = [];

      lines.forEach((line, index) => {
        if (line.includes('ERROR') || line.includes('FAILED') || line.includes('Exception')) {
          const diagnosis = this.diagnoseError(line);
          if (diagnosis.issue && diagnosis.confidence > 0.7) {
            issues.push({
              line: index + 1,
              message: line.trim(),
              diagnosis
            });
          }
        }
      });

      console.log('=== BUILD LOG ANALYSIS ===\n');
      console.log(`Analyzed ${lines.length} lines from ${logFilePath}\n`);

      if (issues.length > 0) {
        console.log(`Found ${issues.length} potential issue(s):\n`);
        
        issues.forEach((issue, index) => {
          console.log(`${index + 1}. Line ${issue.line}: ${issue.diagnosis.issue.title}`);
          console.log(`   Message: ${issue.message}`);
          console.log(`   Confidence: ${Math.round(issue.diagnosis.confidence * 100)}%`);
          console.log('');
        });

        console.log('Run detailed diagnosis for specific errors:');
        console.log('node scripts/build-diagnostics.js diagnose "error message"');
      } else {
        console.log('No specific issues identified in build log.');
        console.log('Consider running comprehensive validation:');
        console.log('node scripts/validate-build-setup.js');
      }

      console.log('==========================');
    } catch (error) {
      console.error(`Error reading build log: ${error.message}`);
    }
  }

  /**
   * List all known issues and their solutions
   */
  listKnownIssues() {
    console.log('=== KNOWN BUILD ISSUES ===\n');
    
    let index = 1;
    for (const [key, issue] of this.commonIssues) {
      console.log(`${index}. ${issue.title}`);
      console.log(`   ${issue.description}`);
      console.log(`   Solutions: ${issue.solutions.length} available`);
      console.log('');
      index++;
    }
    
    console.log('For detailed diagnosis of a specific error:');
    console.log('node scripts/build-diagnostics.js diagnose "your error message"');
    console.log('==========================');
  }
}

// Export for use in other scripts
module.exports = { BuildDiagnostics };

// Command line interface
if (require.main === module) {
  const diagnostics = new BuildDiagnostics();
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    console.log('Build Diagnostics Utility');
    console.log('Usage:');
    console.log('  node scripts/build-diagnostics.js list                    # List known issues');
    console.log('  node scripts/build-diagnostics.js diagnose "error msg"    # Diagnose specific error');
    console.log('  node scripts/build-diagnostics.js analyze build.log       # Analyze build log file');
    process.exit(0);
  }
  
  const command = args[0];
  
  switch (command) {
    case 'list':
      diagnostics.listKnownIssues();
      break;
      
    case 'diagnose':
      if (args.length < 2) {
        console.error('Error: Please provide an error message to diagnose');
        console.log('Usage: node scripts/build-diagnostics.js diagnose "error message"');
        process.exit(1);
      }
      // Join all remaining arguments to handle multi-word error messages
      const errorMessage = args.slice(1).join(' ');
      diagnostics.generateErrorReport(errorMessage);
      break;
      
    case 'analyze':
      if (args.length < 2) {
        console.error('Error: Please provide a build log file path');
        console.log('Usage: node scripts/build-diagnostics.js analyze build.log');
        process.exit(1);
      }
      diagnostics.analyzeBuildLog(args[1]);
      break;
      
    default:
      console.error(`Unknown command: ${command}`);
      console.log('Available commands: list, diagnose, analyze');
      process.exit(1);
  }
}