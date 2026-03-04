#!/usr/bin/env node

/**
 * Build System Doctor
 * Comprehensive build system diagnostics and resolution tool
 * Integrates validation, diagnostics, and resolution guidance
 */

const { BuildValidator } = require('./validate-build-setup.js');

class BuildSystemDoctor {
  constructor() {
    this.validator = new BuildValidator();
  }

  /**
   * Run comprehensive build system health check
   */
  runHealthCheck() {
    console.log('🏥 Build System Doctor - Health Check\n');
    console.log('Running comprehensive diagnostics...\n');

    // Run validation
    const validationResult = this.validator.runAllValidations();
    
    // Generate health report
    this.generateHealthReport(validationResult);
    
    return validationResult;
  }

  /**
   * Generate comprehensive health report
   */
  generateHealthReport(validationPassed) {
    const results = this.validator.getValidationResults();
    
    console.log('\n🏥 HEALTH REPORT SUMMARY:');
    console.log('========================');
    
    // Overall health status
    if (validationPassed) {
      console.log('🟢 Overall Status: HEALTHY');
      console.log('   Your build system is properly configured');
    } else {
      console.log('🔴 Overall Status: NEEDS ATTENTION');
      console.log('   Critical issues found that need resolution');
    }
    
    // Component health breakdown
    console.log('\n📊 Component Health:');
    const components = ['environment', 'codegen', 'gradle', 'cmake', 'autolinking'];
    
    components.forEach(component => {
      const componentErrors = results.errors.filter(e => e.component === component);
      const componentWarnings = results.warnings.filter(w => w.component === component);
      
      if (componentErrors.length === 0) {
        if (componentWarnings.length === 0) {
          console.log(`   🟢 ${component.toUpperCase()}: Healthy`);
        } else {
          console.log(`   🟡 ${component.toUpperCase()}: Minor issues (${componentWarnings.length} warnings)`);
        }
      } else {
        console.log(`   🔴 ${component.toUpperCase()}: Critical issues (${componentErrors.length} errors)`);
      }
    });
    
    // Priority recommendations
    if (!validationPassed) {
      console.log('\n🎯 Priority Actions:');
      const criticalComponents = results.errors
        .map(e => e.component)
        .filter((component, index, arr) => arr.indexOf(component) === index);
      
      criticalComponents.forEach((component, index) => {
        console.log(`   ${index + 1}. Fix ${component} issues`);
      });
      
      console.log('\n💡 Next Steps:');
      console.log('   1. Address critical errors first');
      console.log('   2. Run validation again: node scripts/validate-build-setup.js');
      console.log('   3. Use resolution guides for specific issues');
    }
    
    console.log('========================');
  }

  /**
   * Quick diagnosis of specific error
   */
  quickDiagnose(errorMessage) {
    console.log('🔍 Quick Diagnosis\n');
    console.log(`Error: ${errorMessage}\n`);
    
    // Simple pattern matching for common issues
    const lowerError = errorMessage.toLowerCase();
    
    if (lowerError.includes('codegen') && lowerError.includes('directory')) {
      console.log('🎯 Likely Issue: Codegen Directory Missing');
      console.log('💡 Quick Fix:');
      console.log('   1. Run: npx react-native codegen');
      console.log('   2. Check New Architecture setup in gradle.properties');
      console.log('   3. Verify TurboModule spec exists');
    } else if (lowerError.includes('task') && lowerError.includes('not found')) {
      console.log('🎯 Likely Issue: Gradle Task Dependencies');
      console.log('💡 Quick Fix:');
      console.log('   1. Add afterEvaluate block to android/build.gradle');
      console.log('   2. Configure proper task dependencies');
      console.log('   3. Ensure React plugin is applied');
    } else if (lowerError.includes('autolinking') || lowerError.includes('config')) {
      console.log('🎯 Likely Issue: Autolinking Configuration');
      console.log('💡 Quick Fix:');
      console.log('   1. Create/update react-native.config.js');
      console.log('   2. Add proper dependency configuration');
      console.log('   3. Verify package import paths');
    } else {
      console.log('❓ Could not identify specific issue');
      console.log('💡 Recommended Actions:');
      console.log('   1. Run full health check: node scripts/build-system-doctor.js health');
      console.log('   2. Check validation report for detailed diagnostics');
    }
    
    console.log('\n📚 For detailed guidance, run:');
    console.log('   node scripts/validate-build-setup.js');
  }

  /**
   * Show available tools and commands
   */
  showHelp() {
    console.log('🏥 Build System Doctor - Available Tools\n');
    
    console.log('📋 Available Commands:');
    console.log('  health     - Run comprehensive health check');
    console.log('  diagnose   - Quick diagnosis of specific error');
    console.log('  validate   - Run detailed validation (alias for validate-build-setup.js)');
    console.log('  help       - Show this help message');
    console.log('');
    
    console.log('🔧 Related Tools:');
    console.log('  scripts/validate-build-setup.js     - Detailed build validation');
    console.log('  scripts/build-diagnostics.js        - Error diagnosis and solutions');
    console.log('  scripts/error-resolution-guide.js   - Step-by-step resolution guides');
    console.log('');
    
    console.log('📖 Usage Examples:');
    console.log('  node scripts/build-system-doctor.js health');
    console.log('  node scripts/build-system-doctor.js diagnose "codegen directory not found"');
    console.log('  node scripts/build-system-doctor.js validate');
    console.log('');
    
    console.log('💡 For best results, run health check first to get comprehensive diagnostics.');
  }
}

// Export for use in other scripts
module.exports = { BuildSystemDoctor };

// Command line interface
if (require.main === module) {
  const doctor = new BuildSystemDoctor();
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    doctor.showHelp();
    process.exit(0);
  }
  
  const command = args[0];
  
  switch (command) {
    case 'health':
      const success = doctor.runHealthCheck();
      process.exit(success ? 0 : 1);
      break;
      
    case 'diagnose':
      if (args.length < 2) {
        console.error('Error: Please provide an error message to diagnose');
        console.log('Usage: node scripts/build-system-doctor.js diagnose "error message"');
        process.exit(1);
      }
      const errorMessage = args.slice(1).join(' ');
      doctor.quickDiagnose(errorMessage);
      break;
      
    case 'validate':
      doctor.validator.runAllValidations();
      break;
      
    case 'help':
      doctor.showHelp();
      break;
      
    default:
      console.error(`Unknown command: ${command}`);
      doctor.showHelp();
      process.exit(1);
  }
}