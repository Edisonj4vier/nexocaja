# API: Préstamos y Productos de Crédito (`/loans`, `/loan-products`)

## Resumen
Gestión integral del ciclo de vida de créditos: líneas de crédito, simulador financiero (Sistema Francés y Alemán), solicitudes con garantes, aprobación/rechazo, desembolso acreditado a cuenta de ahorros, cobro de cuotas con mora y exportación oficial.

## Endpoints de Productos de Crédito (`/api/loan-products`)

- **`GET /api/loan-products`**: Lista los productos de crédito activos. (Roles: `ADMIN`, `CASHIER`, `CUSTOMER_SERVICE`)
- **`GET /api/loan-products/all`**: Lista todos los productos de crédito (activos e inactivos). (Rol: `ADMIN`)
- **`GET /api/loan-products/:id`**: Obtiene el detalle de un producto de crédito. (Roles: `ADMIN`, `CASHIER`, `CUSTOMER_SERVICE`)
- **`POST /api/loan-products`**: Crea una línea de crédito (`code`, `minAmount`, `maxAmount`, `minTermMonths`, `maxTermMonths`, `interestRate`, `lateFeeRate`, `graceDays`, `defaultAmortizationMethod`, `minContributionRatio`). (Rol: `ADMIN`)
- **`PATCH /api/loan-products/:id`**: Actualiza un producto de crédito. (Rol: `ADMIN`)

## Endpoints de Préstamos (`/api/loans`)

- **`POST /api/loans/simulate`**: Calcula tabla de amortización (Francés o Alemán) con comparativa opcional sin guardar en base de datos. (Roles: `ADMIN`, `CASHIER`, `CUSTOMER_SERVICE`)
- **`POST /api/loans/simulate/export?format=pdf|xlsx`**: Exporta la simulación en PDF o Excel. (Roles: `ADMIN`, `CASHIER`, `CUSTOMER_SERVICE`)
- **`GET /api/loans`**: Lista paginada de cartera con filtros (`page`, `limit`, `search`, `status`, `clientId`, `productId`) y resumen de cartera activa, pendientes y mora. (Roles: `ADMIN`, `CASHIER`, `CUSTOMER_SERVICE`)
- **`GET /api/loans/:id`**: Detalle completo del préstamo (socio, producto, cuenta de desembolso, garantes, cuotas, pagos y auditoría). (Roles: `ADMIN`, `CASHIER`, `CUSTOMER_SERVICE`)
- **`POST /api/loans`**: Crea una solicitud de crédito en estado `PENDING_APPROVAL` validando socio activo, rangos del producto y encaje en aportaciones (`minContributionRatio`). (Roles: `ADMIN`, `CASHIER`, `CUSTOMER_SERVICE`)
- **`PATCH /api/loans/:id/approve`**: Aprueba una solicitud (`PENDING_APPROVAL` → `APPROVED`). (Rol: `ADMIN`)
- **`PATCH /api/loans/:id/reject`**: Rechaza una solicitud con motivo (`PENDING_APPROVAL` → `REJECTED`). (Rol: `ADMIN`)
- **`PATCH /api/loans/:id/cancel`**: Anula una solicitud antes del desembolso (`CANCELLED`). (Rol: `ADMIN`)
- **`POST /api/loans/:id/disburse`**: Desembolsa un préstamo `APPROVED`, genera `LoanInstallment[]`, acredita `Account.balance` y registra `Movement` (`LOAN_DISBURSEMENT`). (Roles: `ADMIN`, `CASHIER`)
- **`GET /api/loans/:id/schedule/export?format=pdf|xlsx`**: Exporta la tabla de amortización del préstamo. (Roles: `ADMIN`, `CASHIER`, `CUSTOMER_SERVICE`)
- **`GET /api/loans/:id/payment-quote`**: Calcula próxima cuota, mora al día, monto sugerido y liquidación total. (Roles: `ADMIN`, `CASHIER`, `CUSTOMER_SERVICE`)
- **`POST /api/loans/:id/payments`**: Registra un cobro (`CASH` en caja abierta o `ACCOUNT_DEBIT` a cuenta de ahorros) aplicando prelación **Mora → Interés → Capital**. (Roles: `ADMIN`, `CASHIER`)
- **`GET /api/loans/:id/payments/:paymentId/voucher`**: Descarga el comprobante de pago en PDF (80 mm). (Roles: `ADMIN`, `CASHIER`, `CUSTOMER_SERVICE`)

## Reportes de Cartera (`/api/reports`)

- **`GET /api/reports/loans`**: Reporte de cartera de préstamos (JSON, `xlsx`, `pdf`). (Roles: `ADMIN`, `CASHIER`)
- **`GET /api/reports/loan-delinquency`**: Reporte de morosidad por tramos (`1-30 días`, `31-60 días`, `61-90 días`, `+90 días`) en JSON, `xlsx` y `pdf`. (Roles: `ADMIN`, `CASHIER`)
