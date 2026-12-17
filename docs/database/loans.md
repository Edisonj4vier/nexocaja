# Entidades: Módulo de Préstamos (`loans`)

## 1. `LoanProduct` (`loan_products`)
Define las líneas de crédito configurables por administración.
- **Campos clave:** `code` (único), `name`, `minAmount`, `maxAmount`, `minTermMonths`, `maxTermMonths`, `interestRate` (% anual), `lateFeeRate` (% mora anual), `graceDays`, `defaultAmortizationMethod` (`FRENCH` | `GERMAN`), `minContributionRatio` (% de encaje en aportaciones), `status`.

## 2. `Loan` (`loans`)
Representa un crédito individual desde su solicitud hasta su cancelación.
- **Campos clave:** `loanNumber` (`PR-YYYY-00001`), `clientId`, `productId`, `disbursementAccountId`, `principalAmount`, `interestRate`, `lateFeeRate`, `graceDays`, `termCount`, `frequency` (`MONTHLY` | `BIWEEKLY` | `WEEKLY`), `amortizationMethod`, `totalInterest`, `totalPayable`, `outstandingPrincipal`, `status` (`PENDING_APPROVAL`, `APPROVED`, `ACTIVE`, `OVERDUE`, `PAID_OFF`, `REJECTED`, `CANCELLED`).
- **Auditoría:** `createdById`, `approvedById`, `disbursedById`, `requestedAt`, `approvedAt`, `disbursedAt`, `closedAt`.

## 3. `LoanInstallment` (`loan_installments`)
Tabla de amortización materializada al desembolsar el crédito.
- **Campos clave:** `installmentNumber`, `dueDate`, `principalAmount`, `interestAmount`, `totalAmount`, `remainingBalance`, `paidPrincipal`, `paidInterest`, `paidLateFee`, `lateFeeAmount`, `status` (`PENDING`, `PARTIAL`, `PAID`, `OVERDUE`), `paidAt`.

## 4. `LoanPayment` (`loan_payments`) y `LoanPaymentAllocation` (`loan_payment_allocations`)
Registra cada cobro de cuota (`receiptNumber`: `PAG-YYYY-00001`, `paymentMethod`: `CASH` | `ACCOUNT_DEBIT`) y su distribución auditable por cuota (`lateFeeAmount`, `interestAmount`, `principalAmount`).
- Cuando `paymentMethod = CASH`, se vincula a `CashRegister` (`cashRegisterId`) y suma al arqueo de caja.
- Cuando `paymentMethod = ACCOUNT_DEBIT`, debita `Account` y registra un `Movement` (`LOAN_PAYMENT`).

## 5. `LoanGuarantor` (`loan_guarantors`)
Respaldo de garantes personales vinculados al préstamo (`fullName`, `identificationNumber`, `phone`, `relationship`, `monthlyIncome`, `clientId` opcional).
