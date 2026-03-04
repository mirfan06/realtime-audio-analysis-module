#!/usr/bin/env node

/**
 * Simple wrapper for Build System Doctor
 */

const { BuildSystemDoctor } = require('./build-system-doctor.js');

const doctor = new BuildSystemDoctor();

// Simple command handling
const command = process.argv[2];

if (!command) {
  doctor.showHelp();
} else if (command === 'health') {
  const success = doctor.runHealthCheck();
  process.exit(success ? 0 : 1);
} else if (command === 'diagnose') {
  const errorMessage = process.argv.slice(3).join(' ');
  if (!errorMessage) {
    console.error('Please provide an error message to diagnose');
    process.exit(1);
  }
  doctor.quickDiagnose(errorMessage);
} else if (command === 'validate') {
  const success = doctor.validator.runAllValidations();
  process.exit(success ? 0 : 1);
} else {
  console.error(`Unknown command: ${command}`);
  doctor.showHelp();
  process.exit(1);
}