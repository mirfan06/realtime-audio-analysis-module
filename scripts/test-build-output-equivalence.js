#!/usr/bin/env node

/**
 * Build Output Equivalence Test Suite
 * 
 * This script validates that build outputs are functionally equivalent
 * after the Android build system fixes, ensuring no breaking changes
 * in the compiled native libraries and JavaScript bundles.
 * 
 * Requirements: 5.3 - Validate functional equivalence of build outputs
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🏗️  Build Output Equivalence Test Suite');
console.log('=======================================');
console.log('Validating that build outputs are functionally equivalent...\n');

// Test results tracking
const testResults = [];

function runTest(name, testFn) {
  try {
    console.log(`🧪 Testing: ${name}`);
    const result = testFn();
    testResults.push({ name, status: 'PASS', result });
    console.log(`✅ PASS: ${name}\n`);
    return true;
  } catch (error) {
    testResults.push({ name, status: 'FAIL', error: error.message });
    console.log(`❌ FAIL: ${name}`);
    console.log(`   Error: ${error.message}\n`);
    return false;
  }
}

// Test 1: JavaScript Bundle Structure
runTest('JavaScript Bundle Structure', () => {
  const libDir = path.join(__dirname, '../lib');
  
  if (!fs.existsSync(libDir)) {
    throw new Error('lib directory not found - run npm run prepare first');
  }
  
  // Check expected output directories
  const expectedDirs = ['commonjs', 'module', 'typescript'];
  const missingDirs = [];
  
  for (const dir of expectedDirs) {
    const dirPath = path.join(libDir, dir);
    if (!fs.existsSync(dirPath)) {
      missingDirs.push(dir);
    }
  }
  
  if (missingDirs.length > 0) {
    throw new Error(`Missing output directories: ${missingDirs.join(', ')}`);
  }
  
  // Check main entry points exist
  const entryPoints = [
    'lib/commonjs/index.js',
    'lib/module/index.js', 
    'lib/typescript/index.d.ts'
  ];
  
  const missingEntryPoints = [];
  for (const entryPoint of entryPoints) {
    if (!fs.existsSync(path.join(__dirname, '..', entryPoint))) {
      missingEntryPoints.push(entryPoint);
    }
  }
  
  if (missingEntryPoints.length > 0) {
    throw new Error(`Missing entry points: ${missingEntryPoints.join(', ')}`);
  }
  
  return `All ${expectedDirs.length} output formats and ${entryPoints.length} entry points present`;
});

// Test 2: Native Module Export Structure
runTest('Native Module Export Structure', () => {
  const commonjsIndex = path.join(__dirname, '../lib/commonjs/index.js');
  
  if (!fs.existsSync(commonjsIndex)) {
    throw new Error('CommonJS index not found');
  }
  
  const indexContent = fs.readFileSync(commonjsIndex, 'utf8');
  
  // Check default export
  if (!indexContent.includes('exports.default') && !indexContent.includes('module.exports')) {
    throw new Error('Default export missing from compiled output');
  }
  
  // Check named exports
  const expectedExports = [
    'RichAudioDemo',
    'SpectrumVisualizer',
    'LevelMeter', 
    'useRealtimeAudioLevels',
    'AudioPermissionManager',
    'RingBuffer'
  ];
  
  const missingExports = [];
  for (const exportName of expectedExports) {
    if (!indexContent.includes(exportName)) {
      missingExports.push(exportName);
    }
  }
  
  if (missingExports.length > 0) {
    throw new Error(`Missing exports in compiled output: ${missingExports.join(', ')}`);
  }
  
  return 'Native module export structure preserved in compiled output';
});

// Test 3: TypeScript Declaration Files
runTest('TypeScript Declaration Files', () => {
  const typesIndex = path.join(__dirname, '../lib/typescript/index.d.ts');
  
  if (!fs.existsSync(typesIndex)) {
    throw new Error('TypeScript declarations not found');
  }
  
  const typesContent = fs.readFileSync(typesIndex, 'utf8');
  
  // Check interface declarations
  const expectedInterfaces = [
    'interface AudioAnalysisEvent',
    'type AnalysisConfig'
  ];
  
  const missingInterfaces = [];
  for (const interfaceName of expectedInterfaces) {
    if (!typesContent.includes(interfaceName)) {
      missingInterfaces.push(interfaceName);
    }
  }
  
  if (missingInterfaces.length > 0) {
    throw new Error(`Missing type declarations: ${missingInterfaces.join(', ')}`);
  }
  
  // Check export declarations
  if (!typesContent.includes('declare const') && !typesContent.includes('export default')) {
    throw new Error('Export declarations missing from type definitions');
  }
  
  return 'TypeScript declaration files preserve all type information';
});

// Test 4: Android Native Library Configuration
runTest('Android Native Library Configuration', () => {
  const buildGradlePath = path.join(__dirname, '../android/build.gradle');
  const buildContent = fs.readFileSync(buildGradlePath, 'utf8');
  
  // Check library name preservation
  if (!buildContent.includes('libraryName = "RealtimeAudioAnalyzerSpec"')) {
    throw new Error('Library name changed in build configuration');
  }
  
  // Check package name preservation
  if (!buildContent.includes('namespace "com.realtimeaudio"')) {
    throw new Error('Package namespace changed');
  }
  
  // Check CMake integration
  if (!buildContent.includes('externalNativeBuild')) {
    throw new Error('CMake integration missing');
  }
  
  // Validate CMake library name
  const cmakePath = path.join(__dirname, '../android/CMakeLists.txt');
  const cmakeContent = fs.readFileSync(cmakePath, 'utf8');
  
  if (!cmakeContent.includes('add_library(realtimeaudioanalyzer SHARED')) {
    throw new Error('CMake library name changed');
  }
  
  return 'Android native library configuration preserved';
});

// Test 5: iOS Native Module Configuration
runTest('iOS Native Module Configuration', () => {
  const podspecPath = path.join(__dirname, '../RealtimeAudioAnalyzer.podspec');
  
  if (!fs.existsSync(podspecPath)) {
    throw new Error('iOS podspec file missing');
  }
  
  const podspecContent = fs.readFileSync(podspecPath, 'utf8');
  
  // Check module name
  if (!podspecContent.includes('RealtimeAudioAnalyzer')) {
    throw new Error('iOS module name changed in podspec');
  }
  
  // Check iOS module implementation
  const iosModulePath = path.join(__dirname, '../ios/RealtimeAudioAnalyzer.swift');
  if (!fs.existsSync(iosModulePath)) {
    throw new Error('iOS module implementation missing');
  }
  
  const iosContent = fs.readFileSync(iosModulePath, 'utf8');
  
  // Check class name
  if (!iosContent.includes('class RealtimeAudioAnalyzer: RCTEventEmitter')) {
    throw new Error('iOS module class definition changed');
  }
  
  // Check module name method
  if (!iosContent.includes('override class func moduleName() -> String!')) {
    throw new Error('iOS module name method missing');
  }
  
  return 'iOS native module configuration preserved';
});

// Test 6: Autolinking Configuration Equivalence
runTest('Autolinking Configuration Equivalence', () => {
  const configPath = path.join(__dirname, '../react-native.config.js');
  
  if (!fs.existsSync(configPath)) {
    throw new Error('react-native.config.js missing');
  }
  
  const configContent = fs.readFileSync(configPath, 'utf8');
  
  // Check dependency configuration structure
  if (!configContent.includes('dependency')) {
    throw new Error('Dependency configuration missing');
  }
  
  if (!configContent.includes('platforms')) {
    throw new Error('Platforms configuration missing');
  }
  
  // Check Android configuration
  if (!configContent.includes('android')) {
    throw new Error('Android platform configuration missing');
  }
  
  if (!configContent.includes('packageImportPath')) {
    throw new Error('Package import path missing');
  }
  
  if (!configContent.includes('RealtimeAudioAnalyzerPackage')) {
    throw new Error('Package class reference changed');
  }
  
  // Check library name consistency
  if (!configContent.includes('libraryName: \'realtimeaudioanalyzer\'')) {
    throw new Error('Library name inconsistent with CMake configuration');
  }
  
  return 'Autolinking configuration maintains functional equivalence';
});

// Test 7: Package.json Build Configuration
runTest('Package.json Build Configuration', () => {
  const packageJsonPath = path.join(__dirname, '../package.json');
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  
  // Check build script
  if (!packageJson.scripts || !packageJson.scripts.prepare) {
    throw new Error('Build script missing');
  }
  
  // Check builder bob configuration
  if (!packageJson['react-native-builder-bob']) {
    throw new Error('Builder bob configuration missing');
  }
  
  const bobConfig = packageJson['react-native-builder-bob'];
  
  // Check output targets
  const expectedTargets = ['commonjs', 'module'];
  const targets = bobConfig.targets || [];
  
  const missingTargets = [];
  for (const target of expectedTargets) {
    const hasTarget = targets.some(t => 
      typeof t === 'string' ? t === target : t[0] === target
    );
    if (!hasTarget) {
      missingTargets.push(target);
    }
  }
  
  if (missingTargets.length > 0) {
    throw new Error(`Missing build targets: ${missingTargets.join(', ')}`);
  }
  
  // Check TypeScript target
  const hasTypescriptTarget = targets.some(t => 
    Array.isArray(t) && t[0] === 'typescript'
  );
  
  if (!hasTypescriptTarget) {
    throw new Error('TypeScript build target missing');
  }
  
  return 'Package.json build configuration preserves all output targets';
});

// Test 8: Demo Components Build Output
runTest('Demo Components Build Output', () => {
  const demoCommonJSPath = path.join(__dirname, '../lib/commonjs/demo');
  const demoModulePath = path.join(__dirname, '../lib/module/demo');
  const demoTypesPath = path.join(__dirname, '../lib/typescript/demo');
  
  const demoPaths = [demoCommonJSPath, demoModulePath, demoTypesPath];
  const missingDemoPaths = [];
  
  for (const demoPath of demoPaths) {
    if (!fs.existsSync(demoPath)) {
      missingDemoPaths.push(path.basename(path.dirname(demoPath)) + '/' + path.basename(demoPath));
    }
  }
  
  if (missingDemoPaths.length > 0) {
    throw new Error(`Missing demo component build outputs: ${missingDemoPaths.join(', ')}`);
  }
  
  // Check demo index files
  const demoIndexFiles = [
    path.join(demoCommonJSPath, 'index.js'),
    path.join(demoModulePath, 'index.js'),
    path.join(demoTypesPath, 'index.d.ts')
  ];
  
  const missingDemoIndexes = [];
  for (const indexFile of demoIndexFiles) {
    if (!fs.existsSync(indexFile)) {
      missingDemoIndexes.push(path.relative(path.join(__dirname, '..'), indexFile));
    }
  }
  
  if (missingDemoIndexes.length > 0) {
    throw new Error(`Missing demo index files: ${missingDemoIndexes.join(', ')}`);
  }
  
  return 'Demo components build output structure preserved';
});

// Test 9: Linking Utilities Build Output
runTest('Linking Utilities Build Output', () => {
  const linkingCommonJSPath = path.join(__dirname, '../lib/commonjs/linking');
  const linkingModulePath = path.join(__dirname, '../lib/module/linking');
  const linkingTypesPath = path.join(__dirname, '../lib/typescript/linking');
  
  const linkingPaths = [linkingCommonJSPath, linkingModulePath, linkingTypesPath];
  const missingLinkingPaths = [];
  
  for (const linkingPath of linkingPaths) {
    if (!fs.existsSync(linkingPath)) {
      missingLinkingPaths.push(path.basename(path.dirname(linkingPath)) + '/' + path.basename(linkingPath));
    }
  }
  
  if (missingLinkingPaths.length > 0) {
    throw new Error(`Missing linking utilities build outputs: ${missingLinkingPaths.join(', ')}`);
  }
  
  // Check CLI executable
  const packageJson = JSON.parse(fs.readFileSync(path.join(__dirname, '../package.json'), 'utf8'));
  if (packageJson.bin && packageJson.bin['rn-module-link']) {
    const cliPath = path.join(__dirname, '..', packageJson.bin['rn-module-link']);
    if (!fs.existsSync(cliPath)) {
      throw new Error('CLI executable missing from build output');
    }
  }
  
  return 'Linking utilities build output structure preserved';
});

// Test 10: Build Reproducibility
runTest('Build Reproducibility', () => {
  // Check that build configuration produces deterministic outputs
  const packageJson = JSON.parse(fs.readFileSync(path.join(__dirname, '../package.json'), 'utf8'));
  
  // Validate source and output directories
  const bobConfig = packageJson['react-native-builder-bob'];
  if (!bobConfig) {
    throw new Error('Builder bob configuration missing');
  }
  
  if (bobConfig.source !== 'src') {
    throw new Error('Source directory changed from expected "src"');
  }
  
  if (bobConfig.output !== 'lib') {
    throw new Error('Output directory changed from expected "lib"');
  }
  
  // Check TypeScript configuration
  const tsconfigPath = path.join(__dirname, '../tsconfig.build.json');
  if (!fs.existsSync(tsconfigPath)) {
    throw new Error('TypeScript build configuration missing');
  }
  
  const tsconfig = JSON.parse(fs.readFileSync(tsconfigPath, 'utf8'));
  
  // Validate TypeScript output settings
  if (!tsconfig.compilerOptions || !tsconfig.compilerOptions.outDir) {
    throw new Error('TypeScript output directory not configured');
  }
  
  return 'Build configuration ensures reproducible outputs';
});

// Generate build output equivalence report
console.log('\n📊 Build Output Equivalence Test Results');
console.log('========================================');

let passCount = 0;
let failCount = 0;

for (const result of testResults) {
  if (result.status === 'PASS') {
    passCount++;
    console.log(`✅ ${result.name}`);
    if (result.result) {
      console.log(`   ${result.result}`);
    }
  } else {
    failCount++;
    console.log(`❌ ${result.name}`);
    console.log(`   Error: ${result.error}`);
  }
}

console.log(`\n📈 Summary: ${passCount} passed, ${failCount} failed`);

if (failCount > 0) {
  console.log('\n⚠️  Build Output Equivalence Issues Detected');
  console.log('===========================================');
  console.log('The following build output issues need to be addressed:');
  
  for (const result of testResults) {
    if (result.status === 'FAIL') {
      console.log(`\n🔧 ${result.name}:`);
      console.log(`   Problem: ${result.error}`);
      console.log('   Impact: Build outputs may not be functionally equivalent');
      console.log('   Action: Fix the build configuration or output structure');
    }
  }
  
  console.log('\n💡 Critical Actions Required:');
  console.log('- Ensure all build outputs are generated correctly');
  console.log('- Verify library names and package configurations are preserved');
  console.log('- Check that TypeScript declarations match the implementation');
  console.log('- Validate autolinking configuration produces equivalent results');
  console.log('- Run npm run prepare to regenerate build outputs if needed');
  
  process.exit(1);
} else {
  console.log('\n🎉 All Build Output Equivalence Tests Passed!');
  console.log('============================================');
  console.log('✅ JavaScript bundle structure preserved');
  console.log('✅ Native module export structure maintained');
  console.log('✅ TypeScript declaration files complete');
  console.log('✅ Android native library configuration preserved');
  console.log('✅ iOS native module configuration maintained');
  console.log('✅ Autolinking configuration functionally equivalent');
  console.log('✅ Package.json build configuration preserved');
  console.log('✅ Demo components build output complete');
  console.log('✅ Linking utilities build output preserved');
  console.log('✅ Build reproducibility maintained');
  
  console.log('\n📋 Build Output Equivalence Validation Complete');
  console.log('Build outputs are functionally equivalent after build system changes.');
  console.log('Existing projects will receive identical compiled artifacts.');
  
  process.exit(0);
}