#!/usr/bin/env node

/**
 * Comprehensive Backward Compatibility Test Runner
 * 
 * This script runs all backward compatibility tests to ensure that
 * the Android build system fixes maintain full backward compatibility.
 * 
 * Requirements: 5.1, 5.2, 5.3, 5.4, 5.5
 */

const { execSync } = require('child_process');
const path = require('path');

console.log('🔄 Comprehensive Backward Compatibility Test Runner');
console.log('==================================================');
console.log('Running all backward compatibility tests...\n');

// Test suite configuration
const testSuites = [
  {
    name: 'Backward Compatibility Validation',
    script: 'validate-backward-compatibility.js',
    description: 'Validates that existing project configurations continue to work',
    requirements: ['5.1', '5.2', '5.3', '5.4', '5.5']
  },
  {
    name: 'API Compatibility Test Suite',
    script: 'test-api-compatibility.js', 
    description: 'Tests that public API remains identical',
    requirements: ['5.2']
  },
  {
    name: 'Build Output Equivalence Test Suite',
    script: 'test-build-output-equivalence.js',
    description: 'Validates functional equivalence of build outputs',
    requirements: ['5.3']
  },
  {
    name: 'React Native Version Compatibility Test Suite',
    script: 'test-react-native-version-compatibility.js',
    description: 'Tests compatibility with React Native 0.60+',
    requirements: ['5.4']
  }
];

// Test results tracking
const testResults = [];

function runTestSuite(suite) {
  console.log(`🧪 Running: ${suite.name}`);
  console.log(`📋 Description: ${suite.description}`);
  console.log(`📝 Requirements: ${suite.requirements.join(', ')}`);
  console.log('─'.repeat(60));
  
  try {
    const scriptPath = path.join(__dirname, suite.script);
    const result = execSync(`node "${scriptPath}"`, { 
      encoding: 'utf8',
      stdio: 'pipe',
      timeout: 60000 // 60 second timeout
    });
    
    testResults.push({
      name: suite.name,
      status: 'PASS',
      requirements: suite.requirements,
      output: result
    });
    
    console.log('✅ PASSED\n');
    return true;
    
  } catch (error) {
    testResults.push({
      name: suite.name,
      status: 'FAIL',
      requirements: suite.requirements,
      error: error.message,
      output: error.stdout || error.stderr || ''
    });
    
    console.log('❌ FAILED');
    console.log(`Error: ${error.message}\n`);
    return false;
  }
}

// Run all test suites
console.log('Starting backward compatibility test execution...\n');

let totalPassed = 0;
let totalFailed = 0;

for (const suite of testSuites) {
  const passed = runTestSuite(suite);
  if (passed) {
    totalPassed++;
  } else {
    totalFailed++;
  }
}

// Generate comprehensive report
console.log('\n📊 Comprehensive Backward Compatibility Test Results');
console.log('===================================================');

// Summary by requirement
const requirementResults = {};
for (const result of testResults) {
  for (const req of result.requirements) {
    if (!requirementResults[req]) {
      requirementResults[req] = { passed: 0, failed: 0, tests: [] };
    }
    
    requirementResults[req].tests.push(result.name);
    if (result.status === 'PASS') {
      requirementResults[req].passed++;
    } else {
      requirementResults[req].failed++;
    }
  }
}

console.log('\n📋 Results by Requirement:');
console.log('──────────────────────────');

const requirementDescriptions = {
  '5.1': 'Existing project configurations continue to work',
  '5.2': 'Maintain identical public API and native interfaces', 
  '5.3': 'Validate functional equivalence of build outputs',
  '5.4': 'Test compatibility with existing React Native versions (0.60+)',
  '5.5': 'No changes required to consuming project configurations'
};

for (const [req, results] of Object.entries(requirementResults)) {
  const status = results.failed === 0 ? '✅' : '❌';
  console.log(`${status} Requirement ${req}: ${requirementDescriptions[req]}`);
  console.log(`   Tests: ${results.passed} passed, ${results.failed} failed`);
  console.log(`   Coverage: ${results.tests.join(', ')}`);
}

console.log('\n📈 Overall Summary:');
console.log('──────────────────');
console.log(`Total Test Suites: ${testSuites.length}`);
console.log(`Passed: ${totalPassed}`);
console.log(`Failed: ${totalFailed}`);
console.log(`Success Rate: ${Math.round((totalPassed / testSuites.length) * 100)}%`);

// Detailed results
console.log('\n📝 Detailed Test Results:');
console.log('─────────────────────────');

for (const result of testResults) {
  const status = result.status === 'PASS' ? '✅' : '❌';
  console.log(`${status} ${result.name}`);
  
  if (result.status === 'FAIL') {
    console.log(`   Error: ${result.error}`);
    if (result.output) {
      // Show last few lines of output for context
      const lines = result.output.split('\n').slice(-5);
      console.log('   Last output:');
      lines.forEach(line => {
        if (line.trim()) {
          console.log(`     ${line}`);
        }
      });
    }
  }
}

// Final assessment
if (totalFailed === 0) {
  console.log('\n🎉 All Backward Compatibility Tests Passed!');
  console.log('==========================================');
  console.log('✅ Task 7: Backward Compatibility Preservation - COMPLETE');
  console.log('');
  console.log('Key Achievements:');
  console.log('• Existing project configurations continue to work without changes');
  console.log('• Public API and native interfaces are fully preserved');
  console.log('• Build outputs are functionally equivalent to previous versions');
  console.log('• Full compatibility maintained with React Native 0.60+');
  console.log('• No breaking changes introduced for consuming projects');
  console.log('');
  console.log('The Android build system fixes successfully maintain full backward');
  console.log('compatibility while resolving the build issues. Existing projects');
  console.log('will continue to work without any modifications required.');
  
  process.exit(0);
  
} else {
  console.log('\n⚠️  Backward Compatibility Issues Detected');
  console.log('==========================================');
  console.log(`${totalFailed} out of ${testSuites.length} test suites failed.`);
  console.log('');
  console.log('Critical Actions Required:');
  
  for (const result of testResults) {
    if (result.status === 'FAIL') {
      console.log(`\n🔧 ${result.name}:`);
      console.log(`   Requirements affected: ${result.requirements.join(', ')}`);
      console.log(`   Issue: ${result.error}`);
      console.log('   Action: Review and fix the compatibility issues');
    }
  }
  
  console.log('\n💡 Next Steps:');
  console.log('1. Review the failing test details above');
  console.log('2. Fix the identified compatibility issues');
  console.log('3. Re-run this test suite to verify fixes');
  console.log('4. Ensure no breaking changes are introduced');
  console.log('5. Test with real projects to validate compatibility');
  
  console.log('\n❌ Task 7: Backward Compatibility Preservation - INCOMPLETE');
  console.log('Backward compatibility issues must be resolved before completion.');
  
  process.exit(1);
}