#!/usr/bin/env node

/**
 * Error Resolution Guide
 * Provides step-by-step resolution guidance for Android build system issues
 */

const fs = require('fs');
const path = require('path');

class ErrorResolutionGuide {
  constructor() {
    this.resolutionSteps = new Map();
    this.initializeResolutionSteps();
  }

  /**
   * Initialize step-by-step resolution procedures
   */
  initializeResolutionSteps() {
    this.resolutionSteps.set('CODEGEN_SETUP', {
      title: 'Fix Codegen Directory Issues',
      description: 'Resolve missing codegen directories and New Architecture setup',
      steps: [
        {
          step: 1,
          title: 'Verify New Architecture Configuration',
          actions: [
            'Check android/gradle.properties for newArchEnabled=true',
            'Verify package.json has codegenConfig section',
            'Ensure TurboModule spec file exists in src/'
          ],
          validation: 'Run: node scripts/validate-build-setup.js'
        },
        {
          step: 2,
          title: 'Generate Codegen Files',
          actions: [
            'Run: npx react-native codegen',
            'Check if android/build/generated/source/codegen/ is created',
            'Verify JNI files are generated in codegen/jni/'
          ],
          validation: 'Check directory exists: ls -la android/build/generated/source/codegen/'
        },
        {
          step: 3,
          title: 'Update CMakeLists.txt',
          actions: [
            'Add conditional codegen directory checking',
            'Use if(EXISTS "${CODEGEN_JNI_DIR}") before including codegen',
            'Add fallback behavior for missing codegen'
          ],
          validation: 'Build should not fail if codegen directory is missing'
        },
        {
          step: 4,
          title: 'Configure Gradle Task Dependencies',
          actions: [
            'Add afterEvaluate block in android/build.gradle',
            'Make CMake tasks depend on codegen tasks',
            'Ensure proper task execution order'
          ],
          validation: 'Gradle build should run codegen before CMake'
        }
      ]
    });

    this.resolutionSteps.set('GRADLE_TASKS', {
      title: 'Fix Gradle Task Dependencies',
      description: 'Ensure proper task execution order and dependencies',
      steps: [
        {
          step: 1,
          title: 'Add Architecture Detection',
          actions: [
            'Add isNewArchitectureEnabled() function to build.gradle',
            'Check for newArchEnabled property',
            'Return boolean based on architecture setting'
          ],
          validation: 'Function should return correct architecture state'
        },
        {
          step: 2,
          title: 'Configure Task Dependencies',
          actions: [
            'Add afterEvaluate block to configure dependencies',
            'Find generateCodegenArtifactsFromSchema task',
            'Make externalNativeBuild tasks depend on codegen'
          ],
          validation: 'Tasks should execute in correct order'
        },
        {
          step: 3,
          title: 'Add Error Handling',
          actions: [
            'Add onlyIf conditions to codegen tasks',
            'Create fallback directories if missing',
            'Add proper error messages for failures'
          ],
          validation: 'Build should handle missing components gracefully'
        }
      ]
    });

    this.resolutionSteps.set('AUTOLINKING', {
      title: 'Fix Autolinking Configuration',
      description: 'Configure React Native autolinking for proper module integration',
      steps: [
        {
          step: 1,
          title: 'Create react-native.config.js',
          actions: [
            'Create react-native.config.js in project root',
            'Add dependency.platforms.android configuration',
            'Specify packageImportPath and packageInstance'
          ],
          validation: 'File should exist and be valid JavaScript'
        },
        {
          step: 2,
          title: 'Add Architecture Detection',
          actions: [
            'Add isNewArchEnabled() function to config',
            'Check gradle.properties and environment variables',
            'Return architecture state for conditional config'
          ],
          validation: 'Function should detect architecture correctly'
        },
        {
          step: 3,
          title: 'Configure Codegen Integration',
          actions: [
            'Add codegenConfig for New Architecture',
            'Specify name, type, and jsSrcsDir',
            'Make configuration conditional on architecture'
          ],
          validation: 'Autolinking should work with both architectures'
        }
      ]
    });

    this.resolutionSteps.set('CMAKE_CONFIG', {
      title: 'Fix CMake Configuration',
      description: 'Update CMakeLists.txt for robust build configuration',
      steps: [
        {
          step: 1,
          title: 'Add Architecture Detection',
          actions: [
            'Set NEW_ARCH_ENABLED variable from environment',
            'Check for RCT_NEW_ARCH_ENABLED environment variable',
            'Use conditional compilation based on architecture'
          ],
          validation: 'Architecture should be detected correctly'
        },
        {
          step: 2,
          title: 'Add Conditional Codegen Handling',
          actions: [
            'Check if codegen directory exists before using',
            'Set CODEGEN_AVAILABLE variable based on directory existence',
            'Include codegen sources only if available'
          ],
          validation: 'Build should work with or without codegen'
        },
        {
          step: 3,
          title: 'Configure Library Targets',
          actions: [
            'Create main library target with core sources',
            'Add conditional codegen sources if available',
            'Link codegen libraries only if they exist'
          ],
          validation: 'Library should build successfully'
        }
      ]
    });

    this.resolutionSteps.set('ENVIRONMENT', {
      title: 'Fix Environment Dependencies',
      description: 'Install and configure required development tools',
      steps: [
        {
          step: 1,
          title: 'Install Required Tools',
          actions: [
            'Install Node.js 16+ from nodejs.org',
            'Install Java JDK 11+ (OpenJDK recommended)',
            'Install Android Studio and SDK'
          ],
          validation: 'Check versions: node --version, java -version'
        },
        {
          step: 2,
          title: 'Set Environment Variables',
          actions: [
            'Set ANDROID_HOME to Android SDK path',
            'Add Android SDK tools to PATH',
            'Set JAVA_HOME if required'
          ],
          validation: 'Check: echo $ANDROID_HOME, echo $JAVA_HOME'
        },
        {
          step: 3,
          title: 'Verify React Native Setup',
          actions: [
            'Install React Native CLI: npm install -g @react-native-community/cli',
            'Check React Native version compatibility',
            'Verify autolinking support (RN 0.60+)'
          ],
          validation: 'Run: npx react-native doctor'
        }
      ]
    });
  }

  /**
   * Get resolution steps for a specific issue type
   */
  getResolutionSteps(issueType) {
    return this.resolutionSteps.get(issueType);
  }

  /**
   * Generate interactive resolution guide
   */
  generateInteractiveGuide(issueType) {
    const resolution = this.resolutionSteps.get(issueType);
    
    if (!resolution) {
      console.log(`❌ No resolution guide found for issue type: ${issueType}`);
      console.log('Available issue types:');
      for (const [key, value] of this.resolutionSteps) {
        console.log(`  - ${key}: ${value.title}`);
      }
      return;
    }

    console.log(`=== ${resolution.title} ===\n`);
    console.log(`📝 ${resolution.description}\n`);
    
    resolution.steps.forEach(step => {
      console.log(`🔧 STEP ${step.step}: ${step.title}`);
      console.log('Actions:');
      step.actions.forEach(action => {
        console.log(`  • ${action}`);
      });
      console.log(`✅ Validation: ${step.validation}\n`);
    });
    
    console.log('💡 After completing all steps, run the validation script:');
    console.log('   node scripts/validate-build-setup.js');
    console.log('=======================================');
  }

  /**
   * Generate comprehensive resolution checklist
   */
  generateChecklist(issueType) {
    const resolution = this.resolutionSteps.get(issueType);
    
    if (!resolution) {
      console.log(`No checklist available for issue type: ${issueType}`);
      return;
    }

    console.log(`=== ${resolution.title} Checklist ===\n`);
    
    let checklistNumber = 1;
    resolution.steps.forEach(step => {
      console.log(`${step.step}. ${step.title}`);
      step.actions.forEach(action => {
        console.log(`   [ ] ${action}`);
      });
      console.log(`   [ ] Validation: ${step.validation}`);
      console.log('');
    });
    
    console.log('Final Validation:');
    console.log('[ ] Run: node scripts/validate-build-setup.js');
    console.log('[ ] Build project successfully');
    console.log('[ ] All tests pass');
    console.log('=====================================');
  }

  /**
   * List all available resolution guides
   */
  listAvailableGuides() {
    console.log('=== Available Resolution Guides ===\n');
    
    let index = 1;
    for (const [key, value] of this.resolutionSteps) {
      console.log(`${index}. ${key}`);
      console.log(`   Title: ${value.title}`);
      console.log(`   Description: ${value.description}`);
      console.log(`   Steps: ${value.steps.length}`);
      console.log('');
      index++;
    }
    
    console.log('Usage:');
    console.log('  node scripts/error-resolution-guide.js guide ISSUE_TYPE');
    console.log('  node scripts/error-resolution-guide.js checklist ISSUE_TYPE');
    console.log('===================================');
  }
}

// Export for use in other scripts
module.exports = { ErrorResolutionGuide };

// Command line interface
if (require.main === module) {
  const guide = new ErrorResolutionGuide();
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    console.log('Error Resolution Guide');
    console.log('Usage:');
    console.log('  node scripts/error-resolution-guide.js list                    # List available guides');
    console.log('  node scripts/error-resolution-guide.js guide ISSUE_TYPE        # Show resolution guide');
    console.log('  node scripts/error-resolution-guide.js checklist ISSUE_TYPE    # Show checklist');
    console.log('');
    console.log('Available issue types: CODEGEN_SETUP, GRADLE_TASKS, AUTOLINKING, CMAKE_CONFIG, ENVIRONMENT');
    process.exit(0);
  }
  
  const command = args[0];
  
  switch (command) {
    case 'list':
      guide.listAvailableGuides();
      break;
      
    case 'guide':
      if (args.length < 2) {
        console.error('Error: Please specify an issue type');
        console.log('Usage: node scripts/error-resolution-guide.js guide ISSUE_TYPE');
        process.exit(1);
      }
      guide.generateInteractiveGuide(args[1]);
      break;
      
    case 'checklist':
      if (args.length < 2) {
        console.error('Error: Please specify an issue type');
        console.log('Usage: node scripts/error-resolution-guide.js checklist ISSUE_TYPE');
        process.exit(1);
      }
      guide.generateChecklist(args[1]);
      break;
      
    default:
      console.error(`Unknown command: ${command}`);
      console.log('Available commands: list, guide, checklist');
      process.exit(1);
  }
}