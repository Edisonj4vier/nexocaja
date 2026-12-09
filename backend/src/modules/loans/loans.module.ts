import { Module } from '@nestjs/common';
import { ExportModule } from '../export/export.module';
import { LoanProductsController } from './controllers/loan-products.controller';
import { LoansController } from './controllers/loans.controller';
import { AmortizationService } from './services/amortization.service';
import { LoanProductsService } from './services/loan-products.service';
import { LoansService } from './services/loans.service';

@Module({
  imports: [ExportModule],
  controllers: [LoanProductsController, LoansController],
  providers: [AmortizationService, LoanProductsService, LoansService],
  exports: [AmortizationService, LoanProductsService, LoansService],
})
export class LoansModule {}
