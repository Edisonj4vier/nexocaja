// ***********************************************************
// This example support/e2e.ts is processed and loaded automatically before your test files.
// ***********************************************************

import './commands';

// Prevent uncaught exceptions from failing tests (e.g. 3rd party scripts)
Cypress.on('uncaught:exception', () => {
  // returning false here prevents Cypress from failing the test
  return false;
});
