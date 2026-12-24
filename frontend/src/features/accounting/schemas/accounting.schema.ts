import { z } from 'zod';

export const accountingAccountTypeSchema = z.enum([
  'ASSET',
  'LIABILITY',
  'EQUITY',
  'INCOME',
  'EXPENSE',
]);

export type AccountingAccountType = z.infer<typeof accountingAccountTypeSchema>;

export interface AccountingAccount {
  id: string;
  code: string;
  name: string;
  type: AccountingAccountType;
  level: number;
  parentId: string | null;
  isDetail: boolean;
  allowManual: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  parent?: {
    id: string;
    code: string;
    name: string;
  } | null;
  _count?: {
    children: number;
  };
}

export const createAccountingAccountSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'El código contable es obligatorio.')
    .regex(/^\d{1,12}$/, 'Solo dígitos numéricos (1 a 12).'),
  name: z
    .string()
    .trim()
    .min(2, 'El nombre debe tener al menos 2 caracteres.')
    .max(150, 'Máximo 150 caracteres.'),
  type: accountingAccountTypeSchema,
  parentId: z.string().uuid().optional().or(z.literal('')),
  isDetail: z.boolean(),
  allowManual: z.boolean(),
});

export type CreateAccountingAccountFormValues = z.infer<
  typeof createAccountingAccountSchema
>;

export const updateAccountingAccountSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'El nombre debe tener al menos 2 caracteres.')
    .max(150, 'Máximo 150 caracteres.'),
  isDetail: z.boolean(),
  allowManual: z.boolean(),
  isActive: z.boolean(),
});

export type UpdateAccountingAccountFormValues = z.infer<
  typeof updateAccountingAccountSchema
>;
