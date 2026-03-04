#!/usr/bin/env node

/**
 * Gradle Syntax Validation Script
 * 
 * This script performs basic syntax validation on the Gradle build file
 * to ensure the performance optimizations don't introduce syntax errors.
 */

const fs = require('fs');
const path = require('path');

class GradleSyntaxValidator {
  constructor() {
    this.errors = [];
    this.warnings = [];
    this.projectRoot = path.resolve(__dirname, '..');
  }

  log(level, message) {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] ${level.toUpperCase()}: ${message}`;
    
    switch (level) {
      case 'error':
        this.errors.push(message);
        console.error(`❌ ${logMessage}`);
        break;
      case 'warning':
        this.warnings.push(message);
        console.warn(`⚠️  ${logMessage}`);
        break;
      case 'info':
        console.log(`ℹ️  ${logMessage}`);
        break;
    }
  }

  validateGradleSyntax() {
    this.log('info', 'Validating Gradle build file syntax...');
    
    const buildGradlePath = path.join(this.projectRoot, 'android', 'build.gradle');
    if (!fs.existsSync(buildGradlePath)) {
      this.log('error', 'android/build.gradle not found');
      return false;
    }
    
    const content = fs.readFileSync(buildGradlePath, 'utf8');
    
    // Basic syntax checks
    const lines = content.split('\n');
    let braceCount = 0;
    let parenCount = 0;
    let inString = false;
    let stringChar = null;
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineNum = i + 1;
      
      // Skip comments
      if (line.trim().startsWith('//')) {
        continue;
      }
      
      // Check for basic syntax issues
      for (let j = 0; j < line.length; j++) {
        const char = line[j];
        const prevChar = j > 0 ? line[j - 1] : null;
        
        // Handle string literals
        if ((char === '"' || char === "'") && prevChar !== '\\') {
          if (!inString) {
            inString = true;
            stringChar = char;
          } else if (char === stringChar) {
            inString = false;
            stringChar = null;
          }
          continue;
        }
        
        if (inString) {
          continue;
        }
        
        // Count braces and parentheses
        if (char === '{') braceCount++;
        if (char === '}') braceCount--;
        if (char === '(') parenCount++;
        if (char === ')') parenCount--;
        
        // Check for negative counts (closing without opening)
        if (braceCount < 0) {
          this.log('error', `Unmatched closing brace at line ${lineNum}`);
        }
        if (parenCount < 0) {
          this.log('error', `Unmatched closing parenthesis at line ${lineNum}`);
        }
      }
      
      // Check for common Gradle syntax patterns
      if (line.includes('def ') && !line.includes('=')) {
        this.log('warning', `Possible incomplete function definition at line ${lineNum}`);
      }
      
      if (line.includes('tasks.create(') && !line.includes('{')) {
        // Check if the opening brace is on the next line
        if (i + 1 < lines.length && !lines[i + 1].trim().startsWith('{')) {
          this.log('warning', `Task creation may be missing opening brace at line ${lineNum}`);
        }
      }
    }
    
    // Final counts should be zero
    if (braceCount !== 0) {
      this.log('error', `Unmatched braces: ${braceCount > 0 ? 'missing closing' : 'extra closing'} braces`);
    }
    
    if (parenCount !== 0) {
      this.log('error', `Unmatched parentheses: ${parenCount > 0 ? 'missing closing' : 'extra closing'} parentheses`);
    }
    
    return this.errors.length === 0;
  }

  validateRequiredFunctions() {
    this.log('info', 'Validating required performance optimization functions...');
    
    const buildGradlePath = path.join(this.projectRoot, 'android', 'build.gradle');
    const content = fs.readFileSync(buildGradlePath, 'utf8');
    
    const requiredFunctions = [
      'createBuildPerformanceOptimizationTask',
      'setupCodegenOutputCaching',
      'performIntelligentBuildCleanup',
      'optimizeGradleDaemonSettings',
      'enableBuildOutputCaching',
      'optimizeParallelCompilation',
      'generatePerformanceReport'
    ];
    
    let foundFunctions = 0;
    requiredFunctions.forEach(func => {
      if (content.includes(`def ${func}(`)) {
        foundFunctions++;
        this.log('info', `Found function: ${func}`);
      } else {
        this.log('error', `Missing function: ${func}`);
      }
    });
    
    this.log('info', `Found ${foundFunctions}/${requiredFunctions.length} required functions`);
    return foundFunctions === requiredFunctions.length;
  }

  validateTaskCreation() {
    this.log('info', 'Validating task creation...');
    
    const buildGradlePath = path.join(this.projectRoot, 'android', 'build.gradle');
    const content = fs.readFileSync(buildGradlePath, 'utf8');
    
    // Check for performance optimization task
    if (!content.includes('tasks.create("optimizeBuildPerformance")')) {
      this.log('error', 'Performance optimization task not created');
      return false;
    }
    
    // Check for task group and description
    if (!content.includes('group = "build optimization"')) {
      this.log('warning', 'Performance optimization task missing group');
    }
    
    if (!content.includes('description = "Optimizes build performance')) {
      this.log('warning', 'Performance optimization task missing description');
    }
    
    return true;
  }

  async runValidation() {
    console.log('🔍 Starting Gradle Syntax Validation...\n');
    
    const validations = [
      () => this.validateGradleSyntax(),
      () => this.validateRequiredFunctions(),
      () => this.validateTaskCreation()
    ];
    
    let passedValidations = 0;
    
    for (const validation of validations) {
      try {
        if (validation()) {
          passedValidations++;
        }
      } catch (error) {
        this.log('error', `Validation failed with exception: ${error.message}`);
      }
    }
    
    console.log('\n📊 Validation Summary:');
    console.log(`✅ Passed: ${passedValidations}/${validations.length}`);
    console.log(`❌ Errors: ${this.errors.length}`);
    console.log(`⚠️  Warnings: ${this.warnings.length}`);
    
    if (this.errors.length > 0) {
      console.log('\n❌ Errors found:');
      this.errors.forEach((error, index) => {
        console.log(`  ${index + 1}. ${error}`);
      });
    }
    
    if (this.warnings.length > 0) {
      console.log('\n⚠️  Warnings:');
      this.warnings.forEach((warning, index) => {
        console.log(`  ${index + 1}. ${warning}`);
      });
    }
    
    const success = this.errors.length === 0;
    console.log(`\n${success ? '✅' : '❌'} Gradle syntax validation ${success ? 'PASSED' : 'FAILED'}`);
    
    return success;
  }
}

// Run validation if called directly
if (require.main === module) {
  const validator = new GradleSyntaxValidator();
  validator.runValidation().then(success => {
    process.exit(success ? 0 : 1);
  }).catch(error => {
    console.error('❌ Validation failed with error:', error);
    process.exit(1);
  });
}

module.exports = { GradleSyntaxValidator };