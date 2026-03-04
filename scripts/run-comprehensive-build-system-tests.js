#!/usr/bin/env node

/**
 * Comprehensive Build System Test Orchestrator
 * 
 * This script orchestrates all comprehensive build system tests including:
 * - Test configurations for different architecture scenarios
 * - Integration tests for Gradle, CMake, and autolinking
 * - Compatibility tests for various React Native versions
 * - Performance benchmarks for build optimization validation
 * 
 * Task 10: Add comprehensive build system testing
 * Requirements: 2.5, 3.4
 */

const fs = require('fs');
const path = require('path');

class ComprehensiveBuildSystemTestOrchestrator {
  constructor() {
    this.testSuites = [];
    this.overallResults = {
      totalSuites: 0,
      passedSuites: 0,
      failedSuites: 0,
      totalTests: 0,
      passedTests: 0,
      failedTests: 0,
      totalErrors: 0,
      totalWarnings: 0,
      executionTime: 0
    };
    this.suiteResults = [];
    this.errors = [];
    this.warnings = [];
  }

  log(message) {
    console.log(`[Test Orchestrator] ${message}`);
  }

  warn(message) {
    console.warn(`[Test Orchestrator] WARNING: ${message}`);
    this.warnings.push(message);
  }

  error(message) {
    console.error(`[Test Orchestrator] ERROR: ${message}`);
    this.errors.push(message);
  }

  // Register test suite
  registerTestSuite(name, description, testClass, requirements = []) {
    this.testSuites.push({
      name,
      description,
      testClass,
      requirements,
      status: 'pending'
    });
  }

  // Run individual test suite
  async runTestSuite(suite) {
    this.log(`\n${'='.repeat(60)}`);
    this.log(`Running Test Suite: ${suite.name}`);
    this.log(`Description: ${suite.description}`);
    this.log(`Requirements: ${suite.requirements.join(', ')}`);
    this.log(`${'='.repeat(60)}`);
    
    const startTime = Date.now();
    
    try {
      const tester = new suite.testClass();
      const success = await tester.run();
      const duration = Date.now() - startTime;
      
      // Collect results from the test suite
      const suiteResult = {
        name: suite.name,
        status: success ? 'PASS' : 'FAIL',
        duration,
        requirements: suite.requirements,
        testResults: tester.testResults || [],
        errors: tester.errors || [],
        warnings: tester.warnings || [],
        performanceMetrics: tester.performanceMetrics || {},
        integrationResults: tester.integrationResults || {}
      };
      
      this.suiteResults.push(suiteResult);
      
      // Update overall statistics
      this.overallResults.totalSuites++;
      if (success) {
        this.overallResults.passedSuites++;
        this.log(`✅ Test Suite PASSED: ${suite.name} (${duration}ms)`);
      } else {
        this.overallResults.failedSuites++;
        this.error(`❌ Test Suite FAILED: ${suite.name} (${duration}ms)`);
      }
      
      // Aggregate test statistics
      if (suiteResult.testResults.length > 0) {
        this.overallResults.totalTests += suiteResult.testResults.length;
        this.overallResults.passedTests += suiteResult.testResults.filter(t => t.status === 'PASS').length;
        this.overallResults.failedTests += suiteResult.testResults.filter(t => t.status === 'FAIL').length;
      }
      
      this.overallResults.totalErrors += suiteResult.errors.length;
      this.overallResults.totalWarnings += suiteResult.warnings.length;
      
      suite.status = success ? 'passed' : 'failed';
      return success;
      
    } catch (error) {
      const duration = Date.now() - startTime;
      
      this.error(`Test Suite execution failed: ${suite.name} - ${error.message}`);
      
      const suiteResult = {
        name: suite.name,
        status: 'ERROR',
        duration,
        requirements: suite.requirements,
        error: error.message,
        testResults: [],
        errors: [error.message],
        warnings: []
      };
      
      this.suiteResults.push(suiteResult);
      this.overallResults.totalSuites++;
      this.overallResults.failedSuites++;
      this.overallResults.totalErrors++;
      
      suite.status = 'error';
      return false;
    }
  }

  // Generate comprehensive test report
  generateComprehensiveReport() {
    this.log('\n=== Generating Comprehensive Test Report ===');
    
    const report = {
      timestamp: new Date().toISOString(),
      summary: {
        ...this.overallResults,
        successRate: this.overallResults.totalSuites > 0 ? 
          (this.overallResults.passedSuites / this.overallResults.totalSuites * 100).toFixed(1) : 0,
        testSuccessRate: this.overallResults.totalTests > 0 ? 
          (this.overallResults.passedTests / this.overallResults.totalTests * 100).toFixed(1) : 0
      },
      testSuites: this.testSuites.map(suite => ({
        name: suite.name,
        description: suite.description,
        requirements: suite.requirements,
        status: suite.status
      })),
      suiteResults: this.suiteResults,
      requirementsCoverage: this.calculateRequirementsCoverage(),
      performanceAnalysis: this.analyzePerformanceMetrics(),
      recommendations: this.generateRecommendations()
    };
    
    // Write comprehensive report
    const reportPath = path.join(__dirname, '../build/comprehensive-build-system-test-report.json');
    const reportDir = path.dirname(reportPath);
    
    if (!fs.existsSync(reportDir)) {
      fs.mkdirSync(reportDir, { recursive: true });
    }
    
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    
    // Generate summary report
    this.generateSummaryReport(report);
    
    this.log(`Comprehensive report written to: ${reportPath}`);
    return report;
  }

  // Calculate requirements coverage
  calculateRequirementsCoverage() {
    const requirementsCoverage = {};
    
    for (const suite of this.testSuites) {
      for (const req of suite.requirements) {
        if (!requirementsCoverage[req]) {
          requirementsCoverage[req] = {
            testSuites: [],
            status: 'UNKNOWN',
            coverage: 0
          };
        }
        
        requirementsCoverage[req].testSuites.push({
          name: suite.name,
          status: suite.status
        });
      }
    }
    
    // Calculate coverage status for each requirement
    for (const [req, info] of Object.entries(requirementsCoverage)) {
      const totalSuites = info.testSuites.length;
      const passedSuites = info.testSuites.filter(s => s.status === 'passed').length;
      
      info.coverage = totalSuites > 0 ? (passedSuites / totalSuites * 100) : 0;
      
      if (info.coverage >= 100) {
        info.status = 'FULLY_COVERED';
      } else if (info.coverage >= 75) {
        info.status = 'MOSTLY_COVERED';
      } else if (info.coverage >= 50) {
        info.status = 'PARTIALLY_COVERED';
      } else {
        info.status = 'POORLY_COVERED';
      }
    }
    
    return requirementsCoverage;
  }

  // Analyze performance metrics across all test suites
  analyzePerformanceMetrics() {
    const performanceAnalysis = {
      buildConfiguration: {
        samples: [],
        averageTime: 0,
        minTime: Infinity,
        maxTime: 0
      },
      buildValidation: {
        samples: [],
        averageTime: 0,
        minTime: Infinity,
        maxTime: 0
      },
      architectureDetection: {
        samples: [],
        averageTime: 0,
        minTime: Infinity,
        maxTime: 0
      }
    };
    
    for (const suiteResult of this.suiteResults) {
      if (suiteResult.performanceMetrics) {
        const metrics = suiteResult.performanceMetrics;
        
        // Aggregate build configuration metrics
        if (metrics.buildConfiguration) {
          for (const [arch, data] of Object.entries(metrics.buildConfiguration)) {
            performanceAnalysis.buildConfiguration.samples.push({
              suite: suiteResult.name,
              architecture: arch,
              average: data.average,
              minimum: data.minimum,
              maximum: data.maximum
            });
            
            performanceAnalysis.buildConfiguration.minTime = Math.min(
              performanceAnalysis.buildConfiguration.minTime, 
              data.minimum
            );
            performanceAnalysis.buildConfiguration.maxTime = Math.max(
              performanceAnalysis.buildConfiguration.maxTime, 
              data.maximum
            );
          }
        }
        
        // Aggregate build validation metrics
        if (metrics.buildValidation) {
          performanceAnalysis.buildValidation.samples.push({
            suite: suiteResult.name,
            average: metrics.buildValidation.average,
            minimum: metrics.buildValidation.minimum,
            maximum: metrics.buildValidation.maximum
          });
          
          performanceAnalysis.buildValidation.minTime = Math.min(
            performanceAnalysis.buildValidation.minTime, 
            metrics.buildValidation.minimum
          );
          performanceAnalysis.buildValidation.maxTime = Math.max(
            performanceAnalysis.buildValidation.maxTime, 
            metrics.buildValidation.maximum
          );
        }
      }
    }
    
    // Calculate overall averages
    if (performanceAnalysis.buildConfiguration.samples.length > 0) {
      const totalAvg = performanceAnalysis.buildConfiguration.samples.reduce((sum, sample) => sum + sample.average, 0);
      performanceAnalysis.buildConfiguration.averageTime = totalAvg / performanceAnalysis.buildConfiguration.samples.length;
    }
    
    if (performanceAnalysis.buildValidation.samples.length > 0) {
      const totalAvg = performanceAnalysis.buildValidation.samples.reduce((sum, sample) => sum + sample.average, 0);
      performanceAnalysis.buildValidation.averageTime = totalAvg / performanceAnalysis.buildValidation.samples.length;
    }
    
    return performanceAnalysis;
  }

  // Generate recommendations based on test results
  generateRecommendations() {
    const recommendations = [];
    
    // Check overall success rate
    const successRate = this.overallResults.totalSuites > 0 ? 
      (this.overallResults.passedSuites / this.overallResults.totalSuites * 100) : 0;
    
    if (successRate < 100) {
      recommendations.push({
        type: 'CRITICAL',
        category: 'Test Failures',
        message: `${this.overallResults.failedSuites} test suite(s) failed. Review and fix failing tests before deployment.`,
        action: 'Fix failing test suites and re-run comprehensive tests'
      });
    }
    
    // Check error count
    if (this.overallResults.totalErrors > 0) {
      recommendations.push({
        type: 'HIGH',
        category: 'Error Handling',
        message: `${this.overallResults.totalErrors} error(s) detected across test suites.`,
        action: 'Review error logs and implement fixes for detected issues'
      });
    }
    
    // Check warning count
    if (this.overallResults.totalWarnings > 5) {
      recommendations.push({
        type: 'MEDIUM',
        category: 'Code Quality',
        message: `${this.overallResults.totalWarnings} warning(s) detected. Consider addressing warnings for better code quality.`,
        action: 'Review warnings and implement improvements where applicable'
      });
    }
    
    // Check requirements coverage
    const requirementsCoverage = this.calculateRequirementsCoverage();
    const poorlyCoveredReqs = Object.entries(requirementsCoverage)
      .filter(([req, info]) => info.status === 'POORLY_COVERED' || info.status === 'PARTIALLY_COVERED')
      .map(([req, info]) => req);
    
    if (poorlyCoveredReqs.length > 0) {
      recommendations.push({
        type: 'MEDIUM',
        category: 'Test Coverage',
        message: `Requirements ${poorlyCoveredReqs.join(', ')} have insufficient test coverage.`,
        action: 'Add additional test cases to improve requirements coverage'
      });
    }
    
    // Performance recommendations
    const performanceAnalysis = this.analyzePerformanceMetrics();
    
    if (performanceAnalysis.buildConfiguration.averageTime > 100) {
      recommendations.push({
        type: 'LOW',
        category: 'Performance',
        message: `Build configuration average time (${performanceAnalysis.buildConfiguration.averageTime.toFixed(2)}ms) exceeds recommended threshold.`,
        action: 'Consider optimizing build configuration for better performance'
      });
    }
    
    if (performanceAnalysis.buildValidation.averageTime > 5000) {
      recommendations.push({
        type: 'LOW',
        category: 'Performance',
        message: `Build validation average time (${performanceAnalysis.buildValidation.averageTime.toFixed(2)}ms) exceeds recommended threshold.`,
        action: 'Consider optimizing build validation for better performance'
      });
    }
    
    // Success recommendations
    if (successRate === 100 && this.overallResults.totalErrors === 0) {
      recommendations.push({
        type: 'SUCCESS',
        category: 'Deployment Ready',
        message: 'All comprehensive build system tests passed successfully.',
        action: 'Build system is ready for production deployment'
      });
    }
    
    return recommendations;
  }

  // Generate summary report
  generateSummaryReport(report) {
    console.log('\n' + '='.repeat(80));
    console.log('COMPREHENSIVE BUILD SYSTEM TEST SUMMARY');
    console.log('='.repeat(80));
    
    console.log(`\n📊 OVERALL STATISTICS:`);
    console.log(`  Test Suites: ${report.summary.totalSuites} (${report.summary.passedSuites} passed, ${report.summary.failedSuites} failed)`);
    console.log(`  Individual Tests: ${report.summary.totalTests} (${report.summary.passedTests} passed, ${report.summary.failedTests} failed)`);
    console.log(`  Success Rate: ${report.summary.successRate}% (suites), ${report.summary.testSuccessRate}% (tests)`);
    console.log(`  Errors: ${report.summary.totalErrors}`);
    console.log(`  Warnings: ${report.summary.totalWarnings}`);
    console.log(`  Execution Time: ${report.summary.executionTime}ms`);
    
    console.log(`\n🧪 TEST SUITE RESULTS:`);
    for (const suite of report.testSuites) {
      const statusIcon = suite.status === 'passed' ? '✅' : suite.status === 'failed' ? '❌' : '⚠️';
      console.log(`  ${statusIcon} ${suite.name} - ${suite.description}`);
      console.log(`     Requirements: ${suite.requirements.join(', ')}`);
    }
    
    console.log(`\n📋 REQUIREMENTS COVERAGE:`);
    for (const [req, info] of Object.entries(report.requirementsCoverage)) {
      const statusIcon = info.status === 'FULLY_COVERED' ? '✅' : 
                        info.status === 'MOSTLY_COVERED' ? '🟡' : 
                        info.status === 'PARTIALLY_COVERED' ? '🟠' : '❌';
      console.log(`  ${statusIcon} Requirement ${req}: ${info.coverage.toFixed(1)}% coverage (${info.testSuites.length} test suites)`);
    }
    
    console.log(`\n⚡ PERFORMANCE ANALYSIS:`);
    if (report.performanceAnalysis.buildConfiguration.samples.length > 0) {
      console.log(`  Build Configuration: ${report.performanceAnalysis.buildConfiguration.averageTime.toFixed(2)}ms avg`);
      console.log(`    Range: ${report.performanceAnalysis.buildConfiguration.minTime.toFixed(2)}ms - ${report.performanceAnalysis.buildConfiguration.maxTime.toFixed(2)}ms`);
    }
    if (report.performanceAnalysis.buildValidation.samples.length > 0) {
      console.log(`  Build Validation: ${report.performanceAnalysis.buildValidation.averageTime.toFixed(2)}ms avg`);
      console.log(`    Range: ${report.performanceAnalysis.buildValidation.minTime.toFixed(2)}ms - ${report.performanceAnalysis.buildValidation.maxTime.toFixed(2)}ms`);
    }
    
    console.log(`\n💡 RECOMMENDATIONS:`);
    for (const rec of report.recommendations) {
      const typeIcon = rec.type === 'CRITICAL' ? '🚨' : 
                      rec.type === 'HIGH' ? '⚠️' : 
                      rec.type === 'MEDIUM' ? '🟡' : 
                      rec.type === 'LOW' ? 'ℹ️' : '✅';
      console.log(`  ${typeIcon} [${rec.type}] ${rec.category}: ${rec.message}`);
      console.log(`     Action: ${rec.action}`);
    }
    
    console.log('\n' + '='.repeat(80));
    
    if (report.summary.successRate >= 100) {
      console.log('🎉 ALL COMPREHENSIVE BUILD SYSTEM TESTS PASSED!');
      console.log('The Android build system fix is ready for production deployment.');
    } else if (report.summary.successRate >= 90) {
      console.log('👍 MOST TESTS PASSED - Minor issues to address');
      console.log('Review failed tests and address any critical issues.');
    } else {
      console.log('⚠️  ATTENTION NEEDED - Several test failures detected');
      console.log('Address failed tests before considering the build system ready.');
    }
    
    console.log('='.repeat(80));
  }

  // Run all comprehensive build system tests
  async run() {
    this.log('Starting Comprehensive Build System Testing...');
    const overallStartTime = Date.now();
    
    try {
      // Register all test suites
      this.registerTestSuites();
      
      this.log(`Registered ${this.testSuites.length} test suites`);
      
      // Run all test suites
      let allPassed = true;
      
      for (const suite of this.testSuites) {
        const success = await this.runTestSuite(suite);
        if (!success) {
          allPassed = false;
        }
      }
      
      this.overallResults.executionTime = Date.now() - overallStartTime;
      
      // Generate comprehensive report
      const report = this.generateComprehensiveReport();
      
      this.log(`\nComprehensive build system testing completed in ${this.overallResults.executionTime}ms`);
      
      return allPassed;
      
    } catch (error) {
      this.error(`Comprehensive testing failed: ${error.message}`);
      return false;
    }
  }

  // Register all test suites
  registerTestSuites() {
    // Import test classes
    const { ComprehensiveBuildSystemTester } = require('./comprehensive-build-system-tests.js');
    const { BuildSystemTestConfigurations } = require('./build-system-test-configurations.js');
    const { BuildSystemIntegrationTester } = require('./build-system-integration-tests.js');
    
    // Register test suites
    this.registerTestSuite(
      'Comprehensive Build System Tests',
      'Core build system testing with architecture scenarios, compatibility tests, and performance benchmarks',
      ComprehensiveBuildSystemTester,
      ['2.5', '3.4']
    );
    
    this.registerTestSuite(
      'Build System Test Configurations',
      'Test configurations for different architecture scenarios and edge cases',
      BuildSystemTestConfigurations,
      ['2.5']
    );
    
    this.registerTestSuite(
      'Build System Integration Tests',
      'Integration tests for Gradle, CMake, and autolinking components',
      BuildSystemIntegrationTester,
      ['3.4']
    );
  }
}

// Run comprehensive tests if called directly
if (require.main === module) {
  const orchestrator = new ComprehensiveBuildSystemTestOrchestrator();
  orchestrator.run().then(success => {
    process.exit(success ? 0 : 1);
  }).catch(error => {
    console.error('Comprehensive build system testing failed:', error);
    process.exit(1);
  });
}

module.exports = { ComprehensiveBuildSystemTestOrchestrator };