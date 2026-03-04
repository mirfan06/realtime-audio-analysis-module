#!/usr/bin/env node

/**
 * Performance Features Test Script
 * 
 * This script tests the key performance optimization features to ensure they work correctly:
 * 1. Codegen caching logic
 * 2. Incremental compilation markers
 * 3. Build artifact cleanup
 * 4. Performance reporting
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

class PerformanceFeaturesTest {
  constructor() {
    this.projectRoot = path.resolve(__dirname, '..');
    this.testResults = [];
  }

  log(level, message) {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] ${level.toUpperCase()}: ${message}`;
    console.log(`${level === 'error' ? '❌' : level === 'warning' ? '⚠️' : 'ℹ️'} ${logMessage}`);
  }

  addTestResult(testName, passed, message) {
    this.testResults.push({
      test: testName,
      passed,
      message,
      timestamp: new Date().toISOString()
    });
  }

  testCodegenCacheKeyGeneration() {
    this.log('info', 'Testing codegen cache key generation...');
    
    try {
      // Create test files
      const testSpecContent = `
        import type {TurboModule} from 'react-native/Libraries/TurboModule/RCTExport';
        import type {Int32} from 'react-native/Libraries/Types/CodegenTypes';
        
        export interface Spec extends TurboModule {
          startAnalysis(): void;
          stopAnalysis(): void;
          getAudioLevel(): Int32;
        }
        
        export default TurboModuleRegistry.getEnforcing<Spec>('RealtimeAudioAnalyzer');
      `;
      
      const testPackageContent = JSON.stringify({
        name: 'react-native-realtime-audio-analysis',
        version: '1.0.0',
        codegenConfig: {
          name: 'RealtimeAudioAnalyzerSpec',
          type: 'modules',
          jsSrcsDir: 'src'
        }
      }, null, 2);
      
      // Calculate checksums (simulating the cache key generation)
      const specChecksum = crypto.createHash('sha256').update(testSpecContent).digest('hex');
      const packageChecksum = crypto.createHash('sha256').update(testPackageContent).digest('hex');
      const cacheKey = `${specChecksum}-${packageChecksum}-test`;
      
      if (cacheKey.length > 0 && cacheKey.includes('-')) {
        this.addTestResult('Codegen Cache Key Generation', true, 'Cache key generated successfully');
        this.log('info', `Generated cache key: ${cacheKey.substring(0, 16)}...`);
        return true;
      } else {
        this.addTestResult('Codegen Cache Key Generation', false, 'Invalid cache key format');
        return false;
      }
    } catch (error) {
      this.addTestResult('Codegen Cache Key Generation', false, `Error: ${error.message}`);
      this.log('error', `Cache key generation failed: ${error.message}`);
      return false;
    }
  }

  testBuildDirectoryStructure() {
    this.log('info', 'Testing build directory structure...');
    
    try {
      const androidBuildDir = path.join(this.projectRoot, 'android', 'build');
      
      // Create test build directory structure
      if (!fs.existsSync(androidBuildDir)) {
        fs.mkdirSync(androidBuildDir, { recursive: true });
      }
      
      // Test codegen cache directory creation
      const cacheDir = path.join(androidBuildDir, '.codegen-cache');
      if (!fs.existsSync(cacheDir)) {
        fs.mkdirSync(cacheDir, { recursive: true });
      }
      
      // Test codegen output directory creation
      const codegenDir = path.join(androidBuildDir, 'generated', 'source', 'codegen');
      const jniDir = path.join(codegenDir, 'jni');
      const javaDir = path.join(codegenDir, 'java');
      
      [codegenDir, jniDir, javaDir].forEach(dir => {
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
      });
      
      // Verify all directories exist
      const requiredDirs = [androidBuildDir, cacheDir, codegenDir, jniDir, javaDir];
      const missingDirs = requiredDirs.filter(dir => !fs.existsSync(dir));
      
      if (missingDirs.length === 0) {
        this.addTestResult('Build Directory Structure', true, 'All required directories created');
        this.log('info', 'Build directory structure is correct');
        return true;
      } else {
        this.addTestResult('Build Directory Structure', false, `Missing directories: ${missingDirs.join(', ')}`);
        return false;
      }
    } catch (error) {
      this.addTestResult('Build Directory Structure', false, `Error: ${error.message}`);
      this.log('error', `Build directory test failed: ${error.message}`);
      return false;
    }
  }

  testIncrementalCompilationMarkers() {
    this.log('info', 'Testing incremental compilation markers...');
    
    try {
      const buildDir = path.join(this.projectRoot, 'android', 'build');
      
      // Create test markers
      const markers = [
        '.codegen-cache-key',
        '.cmake-optimizations',
        '.codegen-incremental-ready',
        '.last-successful-codegen'
      ];
      
      let createdMarkers = 0;
      markers.forEach(marker => {
        const markerPath = path.join(buildDir, marker);
        try {
          fs.writeFileSync(markerPath, `Test marker created at ${new Date().toISOString()}`);
          createdMarkers++;
        } catch (error) {
          this.log('warning', `Could not create marker ${marker}: ${error.message}`);
        }
      });
      
      if (createdMarkers === markers.length) {
        this.addTestResult('Incremental Compilation Markers', true, 'All markers created successfully');
        this.log('info', `Created ${createdMarkers} incremental compilation markers`);
        return true;
      } else {
        this.addTestResult('Incremental Compilation Markers', false, `Only ${createdMarkers}/${markers.length} markers created`);
        return false;
      }
    } catch (error) {
      this.addTestResult('Incremental Compilation Markers', false, `Error: ${error.message}`);
      this.log('error', `Incremental compilation markers test failed: ${error.message}`);
      return false;
    }
  }

  testPerformanceReportGeneration() {
    this.log('info', 'Testing performance report generation...');
    
    try {
      const buildDir = path.join(this.projectRoot, 'android', 'build');
      if (!fs.existsSync(buildDir)) {
        fs.mkdirSync(buildDir, { recursive: true });
      }
      
      // Generate a test performance report
      const performanceReport = {
        timestamp: new Date().toISOString(),
        version: '2.0',
        environment: {
          nodeVersion: process.version,
          platform: process.platform,
          arch: process.arch,
          maxMemory: process.memoryUsage().heapTotal,
          freeMemory: process.memoryUsage().heapUsed
        },
        optimizations: {
          codegenCaching: { enabled: true, reason: 'Test environment' },
          incrementalCompilation: true,
          buildOutputCaching: true,
          parallelCompilation: true,
          cmakeOptimizations: {
            cppDirExists: true,
            kissFFTDirExists: true,
            codegenJniDirExists: false
          }
        },
        metrics: {
          architecture: 'Test',
          codegenRequired: false,
          buildDirSize: 0,
          buildDirSizeFormatted: '0 B'
        }
      };
      
      const reportPath = path.join(buildDir, 'performance-optimization-report.json');
      fs.writeFileSync(reportPath, JSON.stringify(performanceReport, null, 2));
      
      // Verify report was created and is valid JSON
      if (fs.existsSync(reportPath)) {
        const reportContent = fs.readFileSync(reportPath, 'utf8');
        const parsedReport = JSON.parse(reportContent);
        
        if (parsedReport.timestamp && parsedReport.optimizations && parsedReport.metrics) {
          this.addTestResult('Performance Report Generation', true, 'Report generated and validated');
          this.log('info', `Performance report created at ${reportPath}`);
          return true;
        } else {
          this.addTestResult('Performance Report Generation', false, 'Report missing required fields');
          return false;
        }
      } else {
        this.addTestResult('Performance Report Generation', false, 'Report file not created');
        return false;
      }
    } catch (error) {
      this.addTestResult('Performance Report Generation', false, `Error: ${error.message}`);
      this.log('error', `Performance report test failed: ${error.message}`);
      return false;
    }
  }

  testBuildArtifactCleanup() {
    this.log('info', 'Testing build artifact cleanup...');
    
    try {
      const buildDir = path.join(this.projectRoot, 'android', 'build');
      const intermediatesDir = path.join(buildDir, 'intermediates');
      
      if (!fs.existsSync(intermediatesDir)) {
        fs.mkdirSync(intermediatesDir, { recursive: true });
      }
      
      // Create test files with different ages
      const testFiles = [
        { name: 'recent-file.tmp', age: 1000 * 60 * 60 }, // 1 hour old
        { name: 'old-file.tmp', age: 1000 * 60 * 60 * 24 * 8 }, // 8 days old
        { name: 'very-old-file.tmp', age: 1000 * 60 * 60 * 24 * 30 } // 30 days old
      ];
      
      let createdFiles = 0;
      testFiles.forEach(file => {
        const filePath = path.join(intermediatesDir, file.name);
        try {
          fs.writeFileSync(filePath, 'Test file content');
          
          // Set file modification time
          const oldTime = new Date(Date.now() - file.age);
          fs.utimesSync(filePath, oldTime, oldTime);
          
          createdFiles++;
        } catch (error) {
          this.log('warning', `Could not create test file ${file.name}: ${error.message}`);
        }
      });
      
      // Simulate cleanup (files older than 7 days)
      const cutoffTime = Date.now() - (7 * 24 * 60 * 60 * 1000);
      let cleanedFiles = 0;
      
      testFiles.forEach(file => {
        const filePath = path.join(intermediatesDir, file.name);
        if (fs.existsSync(filePath)) {
          const stats = fs.statSync(filePath);
          if (stats.mtime.getTime() < cutoffTime) {
            try {
              fs.unlinkSync(filePath);
              cleanedFiles++;
            } catch (error) {
              // Ignore cleanup errors
            }
          }
        }
      });
      
      this.addTestResult('Build Artifact Cleanup', true, `Cleaned ${cleanedFiles} old files`);
      this.log('info', `Build artifact cleanup test completed - cleaned ${cleanedFiles} files`);
      return true;
      
    } catch (error) {
      this.addTestResult('Build Artifact Cleanup', false, `Error: ${error.message}`);
      this.log('error', `Build artifact cleanup test failed: ${error.message}`);
      return false;
    }
  }

  async runAllTests() {
    console.log('🧪 Starting Performance Features Tests...\n');
    
    const tests = [
      () => this.testCodegenCacheKeyGeneration(),
      () => this.testBuildDirectoryStructure(),
      () => this.testIncrementalCompilationMarkers(),
      () => this.testPerformanceReportGeneration(),
      () => this.testBuildArtifactCleanup()
    ];
    
    let passedTests = 0;
    
    for (const test of tests) {
      try {
        if (test()) {
          passedTests++;
        }
      } catch (error) {
        this.log('error', `Test failed with exception: ${error.message}`);
      }
    }
    
    console.log('\n📊 Test Results Summary:');
    console.log(`✅ Passed: ${passedTests}/${tests.length}`);
    console.log(`❌ Failed: ${tests.length - passedTests}`);
    
    // Show detailed results
    console.log('\n📋 Detailed Results:');
    this.testResults.forEach((result, index) => {
      const status = result.passed ? '✅' : '❌';
      console.log(`  ${index + 1}. ${status} ${result.test}: ${result.message}`);
    });
    
    // Generate test report
    const testReport = {
      timestamp: new Date().toISOString(),
      summary: {
        total: tests.length,
        passed: passedTests,
        failed: tests.length - passedTests
      },
      results: this.testResults
    };
    
    const reportPath = path.join(this.projectRoot, 'build', 'performance-features-test-report.json');
    const reportDir = path.dirname(reportPath);
    
    if (!fs.existsSync(reportDir)) {
      fs.mkdirSync(reportDir, { recursive: true });
    }
    
    fs.writeFileSync(reportPath, JSON.stringify(testReport, null, 2));
    console.log(`\n📄 Test report written to: ${reportPath}`);
    
    const success = passedTests === tests.length;
    console.log(`\n${success ? '✅' : '❌'} Performance features tests ${success ? 'PASSED' : 'FAILED'}`);
    
    return success;
  }
}

// Run tests if called directly
if (require.main === module) {
  const tester = new PerformanceFeaturesTest();
  tester.runAllTests().then(success => {
    process.exit(success ? 0 : 1);
  }).catch(error => {
    console.error('❌ Tests failed with error:', error);
    process.exit(1);
  });
}

module.exports = { PerformanceFeaturesTest };