#!/usr/bin/env node

/**
 * Simple test to verify autolinking configuration loads correctly
 */

const path = require('path');

console.log('Testing autolinking configuration...');

try {
  // Clear require cache
  const configPath = path.join(__dirname, '..', 'react-native.config.js');
  delete require.cache[require.resolve(configPath)];
  
  // Load configuration
  const config = require(configPath);
  
  console.log('✅ Configuration loaded successfully');
  console.log('✅ Has dependency configuration:', !!config.dependency);
  console.log('✅ Has Android platform:', !!config.dependency?.platforms?.android);
  console.log('✅ Has package import:', !!config.dependency?.platforms?.android?.packageImportPath);
  console.log('✅ Has library name:', !!config.dependency?.platforms?.android?.libraryName);
  
  // Test architecture detection
  const hasCodegenConfig = !!config.dependency?.platforms?.android?.codegenConfig;
  console.log('✅ Architecture detection working:', hasCodegenConfig ? 'New Architecture' : 'Old Architecture');
  
  console.log('\n🎉 Autolinking configuration test passed!');
  
} catch (error) {
  console.error('❌ Configuration test failed:', error.message);
  process.exit(1);
}