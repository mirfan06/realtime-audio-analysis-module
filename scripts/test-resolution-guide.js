#!/usr/bin/env node

// Simple test for error resolution guide
const { ErrorResolutionGuide } = require('./error-resolution-guide.js');

console.log('Testing Error Resolution Guide...');

const guide = new ErrorResolutionGuide();

// Test getting resolution steps
const codegenSteps = guide.getResolutionSteps('CODEGEN_SETUP');
if (codegenSteps) {
  console.log(`✅ CODEGEN_SETUP guide found: ${codegenSteps.title}`);
  console.log(`   Steps: ${codegenSteps.steps.length}`);
} else {
  console.log('❌ CODEGEN_SETUP guide not found');
}

// Test all available guides
const availableGuides = ['CODEGEN_SETUP', 'GRADLE_TASKS', 'AUTOLINKING', 'CMAKE_CONFIG', 'ENVIRONMENT'];
availableGuides.forEach(guideType => {
  const steps = guide.getResolutionSteps(guideType);
  if (steps) {
    console.log(`✅ ${guideType}: ${steps.steps.length} steps`);
  } else {
    console.log(`❌ ${guideType}: Not found`);
  }
});

console.log('\n✅ Error resolution guide test completed');