describe('12. Módulo de Préstamos y Crédito', () => {
  beforeEach(() => {
    cy.loginAsAdmin();
  });

  it('12.1 — Simular crédito, generar tabla de amortización y transferir a solicitud', () => {
    cy.intercept('POST', '**/api/loans/simulate').as('simulateLoan');
    cy.visit('/app/loans/simulator');

    cy.contains('Simulador de Crédito y Amortización', { timeout: 8000 }).should('be.visible');
    cy.wait('@simulateLoan').its('response.statusCode').should('eq', 200);

    cy.contains('Tabla de Amortización Proyectada').should('be.visible');
    cy.get('table tbody tr').should('have.length.at.least', 1);

    // Probar transferencia directa desde el simulador hacia Nueva Solicitud
    cy.contains('button', 'Solicitar este Crédito').click({ force: true });
    cy.url({ timeout: 8000 }).should('include', '/app/loans/new');
    cy.contains('Condiciones precargadas desde el').should('be.visible');
  });

  it('12.2 — Visualizar Productos de Crédito configurados', () => {
    cy.visit('/app/loans/products');
    cy.contains('Productos de Crédito', { timeout: 8000 }).should('be.visible');
    cy.contains('button', 'Nuevo Producto').should('be.visible');
    cy.contains('MICRO-01', { timeout: 8000 }).should('be.visible');
  });

  it('12.3 — Visualizar Cartera de Préstamos y KPIs', () => {
    cy.intercept('GET', '**/api/loans*').as('getLoans');
    cy.visit('/app/loans');
    cy.wait('@getLoans');

    cy.contains('Cartera de Préstamos').should('be.visible');
    cy.contains('Cartera Activa').should('be.visible');
    cy.contains('Pendientes de Aprobación').should('be.visible');
    cy.contains('Créditos en Mora').should('be.visible');
    cy.contains('button', 'Nueva Solicitud').should('be.visible');
  });
});
