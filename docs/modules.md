# Documentación de Módulos y Funciones — NexoCaja

Guía consolidada de cada módulo del sistema, sus **funciones**, **endpoints REST**, **roles autorizados** y **rutas del frontend**, además del **plan de alineación contable al CUC oficial de la SEPS** (Ecuador, `Resolución No. SEPS-IGT-IGS-INSESF-INR-INGINT-2023-0345`).

> Para reglas, cuentas oficiales y dinámicas contables, consultar la skill [`.agents/skills/cuc-seps/SKILL.md`](../.agents/skills/cuc-seps/SKILL.md).

---

## Mapa general de roles

| Rol | Alcance principal |
| :--- | :--- |
| **`ADMIN`** | Acceso total: usuarios, configuración de productos, aprobaciones de crédito, contabilidad, cambios de estado y exportaciones administrativas. |
| **`CASHIER`** | Operaciones de ventanilla: apertura/cierre de caja, depósitos, retiros, desembolsos, cobro de cuotas, socios, cuentas, dashboard y reportes. |
| **`CUSTOMER_SERVICE`** | Atención al socio: registro y ficha 360° de socios, apertura y gestión de cuentas/libretas/estados de cuenta, simulación y solicitud de créditos, comprobantes. |

---

## 1. Autenticación (`auth`)
- **Backend:** `backend/src/modules/auth/`
- **Frontend:** `frontend/src/features/auth/LoginPage.tsx` (`/login`)
- **Funciones:**
  - Inicio de sesión con JWT (`POST /api/auth/login`).
  - Consulta de perfil autenticado (`GET /api/auth/profile`).
  - Protección de rutas en backend (`JwtAuthGuard`, `RolesGuard`) y frontend (`ProtectedRoute`, `PublicRoute`).

## 2. Roles (`roles`)
- **Backend:** `backend/src/modules/roles/`
- **Funciones:**
  - Listado de roles disponibles en el sistema (`GET /api/roles`).

## 3. Usuarios (`users`)
- **Backend:** `backend/src/modules/users/` (`ADMIN`)
- **Frontend:** `frontend/src/features/users/UsersPage.tsx` (`/app/users`)
- **Funciones:**
  - Listar usuarios con filtros y paginación (`GET /api/users`).
  - Ver detalle de usuario (`GET /api/users/:id`).
  - Crear usuario y asignar rol (`POST /api/users`).
  - Editar usuario (`PATCH /api/users/:id`).
  - Activar / desactivar usuario (`PATCH /api/users/:id/status`).
  - Exportar listado a Excel (`GET /api/users/export/excel`) y PDF (`GET /api/users/export/pdf`).

## 4. Padrón de Socios y Expediente 360° (`clients`)
- **Backend:** `backend/src/modules/clients/` (`ADMIN`, `CASHIER`, `CUSTOMER_SERVICE`)
- **Frontend:** `ClientsPage.tsx` (`/app/clients`), `ClientProfilePage.tsx` (`/app/clients/:id`)
- **Funciones:**
  - Directorio con búsqueda en tiempo real y paginación (`GET /api/clients`).
  - Registro de socio con asistente de 4 pasos y validación de cédula ecuatoriana (`POST /api/clients`).
  - Consulta básica (`GET /api/clients/:id`) y **Expediente Integral 360°** (`GET /api/clients/:id/360`) con cuentas, préstamos e historial.
  - Actualización de datos del socio (`PATCH /api/clients/:id`).
  - Cambio de estado del socio (`PATCH /api/clients/:id/status` — solo `ADMIN`).
  - Exportación Excel/PDF (`GET /api/clients/export/excel`, `GET /api/clients/export/pdf` — solo `ADMIN`).

## 5. Productos Financieros de Captación (`financial-products`)
- **Backend:** `backend/src/modules/financial-products/`
- **Funciones:**
  - Listar productos activos (`GET /api/financial-products`) o todos incluyendo inactivos (`GET /api/financial-products/all` — solo `ADMIN`).
  - Consultar detalle (`GET /api/financial-products/:id`).
  - Crear y editar productos de ahorro/aportación (`POST /api/financial-products`, `PATCH /api/financial-products/:id` — solo `ADMIN`).
- **Alineación CUC SEPS pendiente:** mapear cuentas de ahorro bajo `210135` con auxiliares de 8 dígitos (`21013501`, `21013502`, `21013503`) y Certificado de Aportación a `3103`.

## 6. Cuentas, Libreta de Ahorros y Beneficiarios (`accounts`)
- **Backend:** `backend/src/modules/accounts/`
- **Frontend:** `AccountsPage.tsx` (`/app/accounts`), `AccountDetailPage.tsx` (`/app/accounts/:id`)
- **Funciones:**
  - Apertura guiada de cuentas con generación de número (`POST /api/accounts`). Al abrir *Ahorro Capital de Trabajo*, se gestiona la apertura vinculada de *Certificado de Aportación* con distribución del depósito inicial.
  - Listado y detalle de cuentas (`GET /api/accounts`, `GET /api/accounts/:id`) con visualización de **Saldo Contable**, **Saldo Bloqueado** (`blockedBalance`) y **Saldo Disponible**.
  - **Estado de Cuenta** en JSON y PDF (`GET /api/accounts/:id/statement`, `GET /api/accounts/:id/statement/pdf`).
  - **Libreta de Ahorros**: emisión (`POST /api/accounts/:id/passbook/issue`), consulta (`GET /api/accounts/:id/passbook`) y PDF (`GET /api/accounts/:id/passbook/pdf`).
  - Actualización de beneficiarios (`PUT /api/accounts/:id/beneficiaries`).
  - Cambio de estado (`PATCH /api/accounts/:id/status` — solo `ADMIN`).
  - Exportación Excel/PDF (`GET /api/accounts/export/excel`, `GET /api/accounts/export/pdf` — solo `ADMIN`).

## 7. Caja Registradora (`cash-registers`)
- **Backend:** `backend/src/modules/cash-registers/` (`ADMIN`, `CASHIER`)
- **Frontend:** `CashRegisterPage.tsx` (`/app/cash-register`)
- **Funciones:**
  - Consultar estado de la caja actual del usuario (`GET /api/cash-registers/current`).
  - Abrir caja con monto inicial (`POST /api/cash-registers/open`).
  - Cerrar caja con arqueo y cuadre (`POST /api/cash-registers/close`).
- **Alineación CUC SEPS pendiente:** contabilización automática de faltantes (`199025`) y sobrantes (`299005`) en el Libro Diario.

## 8. Movimientos y Comprobantes (`movements`)
- **Backend:** `backend/src/modules/movements/`
- **Frontend:** `MovementsPage.tsx` (`/app/movements`)
- **Funciones:**
  - Registro atómico de depósitos (`POST /api/movements/deposit` — incrementa `blockedBalance` cuando corresponde a aportación/bloqueo).
  - Registro atómico de retiros (`POST /api/movements/withdrawal` — valida contra **Saldo Disponible**).
  - Historial filtrable de movimientos (`GET /api/movements`).
  - Comprobante / boucher en JSON (`GET /api/movements/:id/voucher`) y PDF (`GET /api/movements/:id/voucher/pdf`).
  - Exportación Excel/PDF (`GET /api/movements/export/excel`, `GET /api/movements/export/pdf` — solo `ADMIN`).

## 9. Préstamos, Crédito y Aprobaciones (`loans` + `approvals`)
- **Backend:** `backend/src/modules/loans/` (`LoansController` y `LoanProductsController`)
- **Frontend:**
  - `LoansPage.tsx` (`/app/loans`) — Cartera de préstamos y KPIs.
  - `LoanRequestPage.tsx` (`/app/loans/new`) — Solicitud de crédito con garantes.
  - `LoanSimulatorPage.tsx` (`/app/loans/simulator`) — Simulador (Sistema Francés / Alemán).
  - `LoanProductsPage.tsx` (`/app/loans/products`) — Configuración de productos y mapeo CUC.
  - `LoanDetailPage.tsx` (`/app/loans/:id`) — Tabla de amortización, desembolso y pagos.
  - `LoanApprovalsPage.tsx` (`/app/approvals`) — Bandeja de aprobación/rechazo.
- **Funciones de Productos de Crédito (`loan-products`):**
  - Listar activos (`GET /api/loan-products`), todos (`GET /api/loan-products/all` — `ADMIN`), detalle (`GET /api/loan-products/:id`), crear y editar (`POST`/`PATCH` — `ADMIN`).
- **Funciones de Préstamos (`loans`):**
  - Simular crédito (`POST /api/loans/simulate`) y exportar simulación (`POST /api/loans/simulate/export`).
  - Listar y consultar cartera (`GET /api/loans`, `GET /api/loans/:id`).
  - Crear solicitud (`POST /api/loans`).
  - Aprobar, rechazar o cancelar solicitud (`PATCH /api/loans/:id/approve`, `/reject`, `/cancel` — solo `ADMIN`).
  - Desembolsar préstamo (`POST /api/loans/:id/disburse` — `ADMIN`, `CASHIER`).
  - Exportar tabla de amortización (`GET /api/loans/:id/schedule/export`).
  - Cotizar siguiente cuota (`GET /api/loans/:id/payment-quote`).
  - Registrar pago con prelación Mora → Interés → Capital (`POST /api/loans/:id/payments` — `ADMIN`, `CASHIER`).
  - Descargar comprobante de pago en PDF (`GET /api/loans/:id/payments/:paymentId/voucher`).
- **Alineación CUC SEPS pendiente:** migrar campos `accountingPortfolio`, `accountingOverdue`, `accountingInterestIncome`, `accountingLateFeeIncome` y `accountingProvision` de los códigos antiguos (`1301xx`/`5101xx`) a los oficiales (`1402`/`1404`, `1450`/`1452`, `510410`/`510420`/`510450`, `149910`/`149920`).

## 10. Contabilidad (`accounting`)
- **Backend:** `backend/src/modules/accounting/` (solo `ADMIN`)
- **Frontend:**
  - `AccountingPage.tsx` (`/app/accounting`) — Resumen del módulo.
  - `ChartOfAccountsPage.tsx` (`/app/accounting/accounts`) — Plan de Cuentas (CUC / SEPS).
  - `BalanceSheetPage.tsx` (`/app/accounting/balance-sheet`) — Balance General.
- **Funciones actuales:**
  - Listar y filtrar cuentas contables (`GET /api/accounting/accounts`).
  - Consultar detalle (`GET /api/accounting/accounts/:id`).
  - Crear y editar cuentas contables (`POST /api/accounting/accounts`, `PATCH /api/accounting/accounts/:id`).
  - Generar Balance General (`GET /api/accounting/balance-sheet`).

## 11. Dashboard (`dashboard`)
- **Backend:** `backend/src/modules/dashboard/` (`ADMIN`, `CASHIER`)
- **Frontend:** `DashboardPage.tsx` (`/app/dashboard`), `ModulesHubPage.tsx` (`/`)
- **Funciones:**
  - Resumen de KPIs financieros, cartera y últimos movimientos en vivo (`GET /api/dashboard/summary`).
  - Hub principal de navegación por módulos.

## 12. Reportes (`reports`) y Exportación (`export`)
- **Backend:** `backend/src/modules/reports/`, `backend/src/modules/export/` (`ADMIN`, `CASHIER`)
- **Frontend:** `ReportsPage.tsx` (`/app/reports`)
- **Funciones:**
  - Previsualización JSON y exportación **Excel (.xlsx)** / **PDF (.pdf)** para:
    - Socios / Clientes (`GET /api/reports/clients`).
    - Cuentas (`GET /api/reports/accounts`).
    - Movimientos (`GET /api/reports/movements`).
    - Cajas registradoras (`GET /api/reports/cash-registers`).
    - Cartera de préstamos (`GET /api/reports/loans`).
    - Morosidad por tramos (`GET /api/reports/loan-delinquency`).

## 13. Salud del sistema (`health`)
- **Backend:** `backend/src/modules/health/`
- **Funciones:** endpoint de verificación de disponibilidad para despliegue y monitoreo.

---

## Hoja de ruta de alineación al CUC oficial (SEPS 2023)

### Completado
- [x] Creación de la skill oficial [`.agents/skills/cuc-seps/`](../.agents/skills/cuc-seps/SKILL.md) con referencias verificadas contra el PDF de la SEPS.
- [x] Documentación de módulos y funciones en este archivo.
- [x] Implementación de `blockedBalance` y visualización de **Saldo Disponible / Contable / Bloqueado**.
- [x] Parametrización de campos CUC en `loan_products`.

### Próximos pasos planificados
1. **Fase 1 (Corrección CUC oficial):** migración SQL idempotente para realinear `accounting_accounts`, `financial_products`, `loan_products` y `accounting.service.ts` a los códigos verificados (`13` Inversiones, `14` Cartera, `16` CxC, `18` Propiedades y Equipo, `199025`/`299005` Caja, `210135xx` Ahorros, `2105` Restringidos, `3103` Aportes, `410115` Intereses causados, `4402` Provisiones, `45` Operación, `5104` Intereses de cartera, `5490` Servicios).
2. **Fase 2 (Libro Diario):** crear tablas `journal_entries` y `journal_entry_lines`, asientos automáticos por transacción (depósitos, retiros, apertura/cierre de caja, desembolsos, pagos de cuota) con validación `SUM(debit) === SUM(credit)`.
3. **Fase 3 (Estados Financieros):** Estado de Resultados (`5xxx` − `4xxx`), reportes de vencimientos por bandas de maduración (`140205`–`140225`, `140405`–`140425`) y provisión de cartera (`4402` / `1499`).
4. **Fase 4 (Cierre Contable y Auditoría):** asiento de cierre hacia `59` / `3603` / `3604` y reglas de reversión sin reabrir períodos cerrados.
