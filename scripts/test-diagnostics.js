#!/usr/bin/env node

// Simple test for build diagnostics
const { BuildDiagnostics } = require('./build-diagnostics.js');

console.log('Testing Build Diagnostics...');

const diagnostics = new BuildDiagnostics();

// Test diagnosis
const testErrors = [
  'codegen directory not found',
  'generateCodegenArtifactsFromSchema task not found',
  'autolinking configuration missing',
  'TurboModule spec not found',
  'ANDROID_HOME not set'
];

testErrors.forEach((error, index) => {
  console.log(`\nTest ${index + 1}: "${error}"`);
  const result = diagnostics.diagnoseError(error);
  if (result.issue) {
    console.log(`  ✅ Identified: ${result.issue.title} (${Math.round(result.confidence * 100)}%)`);
  } else {
    console.log(`  ❌ Not identified`);
  }
});

console.log('\n✅ Build diagnostics test completed');