#!/usr/bin/env node

/**
 * Fix Autolinking Codegen Issues
 * 
 * This script fixes the common issue where React Native's autolinking system
 * tries to reference codegen directories that don't exist, causing build failures.
 * 
 * Usage: node node_modules/react-native-realtime-audio-analysis/scripts/fix-autolinking-codegen.js
 */

const fs = require('fs');
const path = require('path');

console.log('🔧 React Native Realtime Audio Analysis - Autolinking Fix');
console.log('=========================================================');

function findProjectRoot() {
  let currentDir = process.cwd();
  
  // Look for package.json with react-native dependency
  while (currentDir !== path.dirname(currentDir)) {
    const packageJsonPath = path.join(currentDir, 'package.json');
    if (fs.existsSync(packageJsonPath)) {
      try {
        const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
        if (packageJson.dependencies && packageJson.dependencies['react-native']) {
          return currentDir;
        }
      } catch (error) {
        // Continue searching
      }
    }
    currentDir = path.dirname(currentDir);
  }
  
  return process.cwd();
}

function isNewArchEnabled(projectRoot) {
  // Check gradle.properties
  const gradlePropsPath = path.join(projectRoot, 'android', 'gradle.properties');
  if (fs.existsSync(gradlePropsPath)) {
    const content = fs.readFileSync(gradlePropsPath, 'utf8');
    const match = content.match(/newArchEnabled\s*=\s*(.+)/);
    if (match) {
      return match[1].trim() === 'true';
    }
  }
  
  // Check environment variable
  return process.env.RCT_NEW_ARCH_ENABLED === '1';
}

function createCodegenDirectories(projectRoot) {
  const codegenDirs = [
    'node_modules/react-native-realtime-audio-analysis/android/build/generated/source/codegen',
    'node_modules/react-native-realtime-audio-analysis/android/build/generated/source/codegen/jni',
    'node_modules/react-native-realtime-audio-analysis/android/build/generated/source/codegen/java'
  ];
  
  let created = 0;
  
  for (const dir of codegenDirs) {
    const fullPath = path.join(projectRoot, dir);
    if (!fs.existsSync(fullPath)) {
      try {
        fs.mkdirSync(fullPath, { recursive: true });
        console.log(`✅ Created directory: ${dir}`);
        created++;
      } catch (error) {
        console.warn(`⚠️  Could not create directory ${dir}: ${error.message}`);
      }
    } else {
      console.log(`✅ Directory already exists: ${dir}`);
    }
  }
  
  return created;
}

function createPlaceholderFiles(projectRoot) {
  const placeholderFiles = [
    {
      path: 'node_modules/react-native-realtime-audio-analysis/android/build/generated/source/codegen/jni/placeholder.cpp',
      content: '// Placeholder file to prevent CMake errors\n// This file will be replaced by actual codegen output when New Architecture is properly set up\n'
    },
    {
      path: 'node_modules/react-native-realtime-audio-analysis/android/build/generated/source/codegen/java/placeholder.java',
      content: '// Placeholder file to prevent build errors\n// This file will be replaced by actual codegen output when New Architecture is properly set up\n'
    }
  ];
  
  let created = 0;
  
  for (const file of placeholderFiles) {
    const fullPath = path.join(projectRoot, file.path);
    if (!fs.existsSync(fullPath)) {
      try {
        fs.writeFileSync(fullPath, file.content);
        console.log(`✅ Created placeholder: ${path.basename(file.path)}`);
        created++;
      } catch (error) {
        console.warn(`⚠️  Could not create placeholder ${file.path}: ${error.message}`);
      }
    }
  }
  
  return created;
}

function main() {
  const projectRoot = findProjectRoot();
  console.log(`📁 Project root: ${projectRoot}`);
  
  const newArchEnabled = isNewArchEnabled(projectRoot);
  console.log(`🏗️  Architecture: ${newArchEnabled ? 'New Architecture' : 'Old Architecture'}`);
  
  if (newArchEnabled) {
    console.log('\n🔧 Fixing New Architecture codegen issues...');
    
    const dirsCreated = createCodegenDirectories(projectRoot);
    const filesCreated = createPlaceholderFiles(projectRoot);
    
    console.log(`\n✅ Fix complete! Created ${dirsCreated} directories and ${filesCreated} placeholder files.`);
    console.log('\n📋 Next steps:');
    console.log('1. Run: cd android && ./gradlew clean');
    console.log('2. Run: npx react-native run-android');
    console.log('\n💡 Note: These placeholder files will be replaced by actual codegen output');
    console.log('   when React Native\'s codegen system runs properly.');
    
  } else {
    console.log('\n✅ Old Architecture detected - no codegen fix needed.');
    console.log('   The module should work without additional setup.');
  }
  
  console.log('\n🚀 If you continue to have issues, please check the documentation:');
  console.log('   https://github.com/your-repo/react-native-realtime-audio-analysis#troubleshooting');
}

if (require.main === module) {
  main();
}

module.exports = { createCodegenDirectories, createPlaceholderFiles, isNewArchEnabled };