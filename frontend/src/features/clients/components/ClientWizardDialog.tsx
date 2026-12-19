import { useState, useEffect } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import type { Client } from '@/types';
import {
  User,
  Phone,
  Briefcase,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  validateIdentification,
  validateEcuadorianCedula,
} from '@/utils/ecuadorianIdValidator';
import {
  getEcuadorProvinces,
  getCantonsByProvince,
  getParishesByCanton,
  findCanonicalProvince,
  findCanonicalCanton,
  findCanonicalParish,
} from '@/utils/ecuadorDpa';
import { cn } from '@/lib/utils';
import { UppercaseInput } from '@/components/ui/uppercase-input';
import { CurrencyInput } from '@/components/ui/currency-input';
import { toast } from '@/stores/toast.store';

function normalizeIdType(raw?: string | null): 'CEDULA' | 'RUC' | 'PASAPORTE' {
  const upper = (raw || '').trim().toUpperCase();
  if (upper === 'RUC') return 'RUC';
  if (upper === 'PASAPORTE') return 'PASAPORTE';
  return 'CEDULA';
}

const clientSchema = z
  .object({
    personType: z.enum(['NATURAL', 'LEGAL']),
    identificationType: z.enum(['CEDULA', 'RUC', 'PASAPORTE']),
    identificationNumber: z.string().min(1, 'El número de identificación es requerido'),
    firstName: z.string().min(2, 'El nombre debe tener al menos 2 caracteres'),
    lastName: z.string().min(2, 'El apellido debe tener al menos 2 caracteres'),
    tradeName: z.string().optional(),
    legalRepresentativeId: z.string().optional(),
    birthDate: z.string().optional(),
    gender: z.string().optional(),
    maritalStatus: z.string().optional(),
    nationality: z.string().default('Ecuatoriana'),

    phone: z
      .string()
      .min(1, 'El celular es requerido')
      .regex(/^09\d{8}$/, 'El celular debe tener 10 dígitos y empezar con 09 (ej. 0991234567)'),
    secondaryPhone: z
      .string()
      .optional()
      .refine((val) => !val || /^\d{7,10}$/.test(val), 'El teléfono secundario debe tener entre 7 y 10 dígitos numéricos'),
    email: z
      .string()
      .transform((val) => (val ? val.trim().toLowerCase() : ''))
      .refine((val) => !val || z.string().email().safeParse(val).success, 'Email inválido')
      .optional(),
    province: z.string().optional(),
    city: z.string().optional(),
    parish: z.string().optional(),
    address: z.string().optional(),
    addressReference: z.string().optional(),

    occupation: z.string().optional(),
    profession: z.string().optional(),
    employerCompany: z.string().optional(),
    monthlyIncome: z.union([
      z.literal(''),
      z.coerce.number().min(0, 'El ingreso mensual debe ser mayor o igual a 0'),
    ]).optional(),
    economicActivity: z.string().optional(),
    workAddress: z.string().optional(),
    emergencyContactName: z.string().optional(),
    emergencyContactRelationship: z.string().optional(),
    emergencyContactPhone: z.string().optional(),

    memberType: z.string().default('ACTIVO'),
    agency: z.string().default('Matriz'),
  })
  .superRefine((data, ctx) => {
    const valResult = validateIdentification(
      data.identificationType,
      data.identificationNumber,
      data.personType,
    );
    if (!valResult.isValid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['identificationNumber'],
        message: valResult.error || 'Número de identificación no válido',
      });
    }

    if (data.personType === 'LEGAL') {
      if (!data.lastName || data.lastName.trim().length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['lastName'],
          message: 'La Razón Social debe tener al menos 3 caracteres',
        });
      }
      if (!data.firstName || data.firstName.trim().length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['firstName'],
          message: 'El nombre del Representante Legal es requerido',
        });
      }
      if (data.legalRepresentativeId && data.legalRepresentativeId.trim().length > 0) {
        const repCheck = validateEcuadorianCedula(data.legalRepresentativeId.trim());
        if (!repCheck.isValid) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['legalRepresentativeId'],
            message: repCheck.error || 'Cédula del representante legal inválida',
          });
        }
      }
    }
  });

type ClientFormValues = z.infer<typeof clientSchema>;

const EMPTY_CLIENT_DEFAULTS: ClientFormValues = {
  personType: 'NATURAL',
  identificationType: 'CEDULA',
  identificationNumber: '',
  firstName: '',
  lastName: '',
  tradeName: '',
  legalRepresentativeId: '',
  birthDate: '',
  gender: 'MASCULINO',
  maritalStatus: 'SOLTERO',
  nationality: 'Ecuatoriana',
  phone: '',
  secondaryPhone: '',
  email: '',
  province: '',
  city: '',
  parish: '',
  address: '',
  addressReference: '',
  occupation: '',
  profession: '',
  employerCompany: '',
  monthlyIncome: '',
  economicActivity: '',
  workAddress: '',
  emergencyContactName: '',
  emergencyContactRelationship: '',
  emergencyContactPhone: '',
  memberType: 'ACTIVO',
  agency: 'Matriz',
};

const STEP_FIELDS: Record<number, (keyof ClientFormValues)[]> = {
  1: [
    'personType',
    'identificationType',
    'identificationNumber',
    'firstName',
    'lastName',
    'tradeName',
    'legalRepresentativeId',
    'birthDate',
  ],
  2: ['phone', 'secondaryPhone', 'email', 'province', 'city', 'parish', 'address'],
  3: ['monthlyIncome', 'emergencyContactPhone'],
  4: ['memberType', 'agency'],
};

interface ClientWizardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client: Client | null;
  onSubmit: (data: Record<string, unknown>) => Promise<boolean | void>;
  isLoading: boolean;
}

const STEPS = [
  { id: 1, title: 'Datos Personales', icon: User },
  { id: 2, title: 'Contacto y Domicilio', icon: Phone },
  { id: 3, title: 'Socioeconómico', icon: Briefcase },
  { id: 4, title: 'Afiliación de Socio', icon: ShieldCheck },
];

export function ClientWizardDialog({
  open,
  onOpenChange,
  client,
  onSubmit,
  isLoading,
}: ClientWizardDialogProps) {
  const [currentStep, setCurrentStep] = useState(1);

  const form = useForm<ClientFormValues>({
    resolver: zodResolver(clientSchema) as Resolver<ClientFormValues>,
    defaultValues: EMPTY_CLIENT_DEFAULTS,
  });

  const personType = form.watch('personType') || 'NATURAL';
  const isLegal = personType === 'LEGAL';
  const { isDirty } = form.formState;
  const isEditWithoutChanges = Boolean(client) && !isDirty;

  useEffect(() => {
    if (open) {
      setCurrentStep(1);
      if (client) {
        const canonicalProvince = findCanonicalProvince(client.province);
        const canonicalCity = findCanonicalCanton(canonicalProvince, client.city);
        const canonicalParish = findCanonicalParish(
          canonicalProvince,
          canonicalCity,
          client.parish,
        );
        form.reset({
          personType: client.personType || 'NATURAL',
          identificationType: normalizeIdType(client.identificationType),
          identificationNumber: client.identificationNumber || '',
          firstName: client.firstName || '',
          lastName: client.lastName || '',
          tradeName: client.tradeName || '',
          legalRepresentativeId: client.legalRepresentativeId || '',
          birthDate: client.birthDate ? client.birthDate.split('T')[0] : '',
          gender: client.gender || '',
          maritalStatus: client.maritalStatus || '',
          nationality: client.nationality || 'Ecuatoriana',
          phone: client.phone || '',
          secondaryPhone: client.secondaryPhone || '',
          email: client.email || '',
          province: canonicalProvince,
          city: canonicalCity,
          parish: canonicalParish,
          address: client.address || '',
          addressReference: client.addressReference || '',
          occupation: client.occupation || '',
          profession: client.profession || '',
          employerCompany: client.employerCompany || '',
          monthlyIncome:
            client.monthlyIncome !== undefined &&
            client.monthlyIncome !== null &&
            client.monthlyIncome !== ''
              ? Number(client.monthlyIncome)
              : '',
          economicActivity: client.economicActivity || '',
          workAddress: client.workAddress || '',
          emergencyContactName: client.emergencyContactName || '',
          emergencyContactRelationship: client.emergencyContactRelationship || '',
          emergencyContactPhone: client.emergencyContactPhone || '',
          memberType: client.memberType || 'ACTIVO',
          agency: client.agency || 'Matriz',
        });
      } else {
        form.reset(EMPTY_CLIENT_DEFAULTS);
      }
    }
  }, [open, client, form]);

  const validateStep = async (stepNumber: number): Promise<boolean> => {
    const fields = STEP_FIELDS[stepNumber];
    if (!fields) return true;
    return form.trigger(fields);
  };

  const handleNextStep = async () => {
    const isValid = await validateStep(currentStep);
    if (isValid && currentStep < 4) {
      setCurrentStep((prev) => prev + 1);
    }
  };

  const handleStepSelect = async (targetStep: number) => {
    if (targetStep <= currentStep) {
      setCurrentStep(targetStep);
      return;
    }
    for (let s = currentStep; s < targetStep; s++) {
      const ok = await validateStep(s);
      if (!ok) {
        setCurrentStep(s);
        return;
      }
    }
    setCurrentStep(targetStep);
  };

  const handlePrevStep = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  const onFormSubmit = async (values: ClientFormValues) => {
    if (client && !isDirty) {
      return;
    }
    const payload: Record<string, unknown> = {
      ...values,
      ...(values.personType === 'LEGAL'
        ? { legalRepresentativeName: values.firstName }
        : {
            tradeName: '',
            legalRepresentativeName: '',
            legalRepresentativeId: '',
          }),
    };
    await onSubmit(payload);
  };

  const onInvalidSubmit = (errors: Record<string, { message?: string }>) => {
    const errorKeys = Object.keys(errors) as (keyof ClientFormValues)[];
    for (const stepNum of [1, 2, 3, 4]) {
      const fields = STEP_FIELDS[stepNum];
      const match = errorKeys.find((k) => fields.includes(k));
      if (match) {
        setCurrentStep(stepNum);
        toast.error(
          `Revisa el Paso ${stepNum}`,
          errors[match]?.message || 'Hay campos con errores de validación.',
        );
        return;
      }
    }
    toast.error('Formulario incompleto', 'Revisa los campos marcados en rojo.');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        preventOutsideClose
        className="max-w-2xl sm:max-w-3xl max-h-[92vh] flex flex-col gap-0 p-0 overflow-hidden"
      >
        <DialogHeader className="shrink-0 border-b border-slate-100 dark:border-zinc-800 px-6 pt-5 pb-3 pr-12">
          <div className="flex flex-wrap items-center gap-2.5">
            <User className="w-5 h-5 text-emerald-600 shrink-0" />
            <DialogTitle className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              {client ? 'Actualizar Ficha de Socio' : 'Registro de Nuevo Socio'}
            </DialogTitle>
            <Badge
              variant="outline"
              className="text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-[11px] font-semibold px-2 py-0.5"
            >
              Paso {currentStep} de 4
            </Badge>
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            Expediente integral del socio para operaciones de ahorro, créditos y aportaciones.
          </p>

          <div className="grid grid-cols-4 gap-2 pt-2.5">
            {STEPS.map((step) => {
              const isActive = currentStep === step.id;
              const isCompleted = currentStep > step.id;

              return (
                <button
                  type="button"
                  key={step.id}
                  onClick={() => void handleStepSelect(step.id)}
                  className={cn(
                    'min-w-0 flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all text-left cursor-pointer select-none',
                    isActive
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                      : isCompleted
                      ? 'text-slate-700 dark:text-zinc-300 bg-slate-50 dark:bg-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-700'
                      : 'text-slate-400 opacity-60 hover:opacity-80'
                  )}
                >
                  <div
                    className={cn(
                      'w-5 h-5 rounded-full flex items-center justify-center text-[10px] shrink-0 font-bold',
                      isCompleted
                        ? 'bg-emerald-600 text-white'
                        : isActive
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300'
                        : 'bg-slate-200 dark:bg-zinc-700 text-slate-500'
                    )}
                  >
                    {isCompleted ? <CheckCircle2 className="w-3.5 h-3.5" /> : step.id}
                  </div>
                  <span className="hidden sm:inline truncate">{step.title}</span>
                </button>
              );
            })}
          </div>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                const target = e.target as HTMLElement | null;
                if (
                  target?.closest(
                    'button, [role="combobox"], [role="option"], textarea, select, a',
                  )
                ) {
                  return;
                }
                e.preventDefault();
                e.stopPropagation();
                if (currentStep < 4) {
                  void handleNextStep();
                }
              }
            }}
            className="min-w-0 flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-6 py-4">
            {/* STEP 1: INFORMACIÓN PERSONAL */}
            {currentStep === 1 && (
              <div className="space-y-4">
                <FormField
                  control={form.control}
                  name="personType"
                  render={({ field }) => (
                    <FormItem className="space-y-1">
                      <FormLabel className="text-xs font-semibold">Tipo de Persona *</FormLabel>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Button
                          type="button"
                          variant={field.value === 'NATURAL' ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => field.onChange('NATURAL')}
                          className={`text-xs h-8 ${
                            field.value === 'NATURAL'
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              : 'text-slate-600'
                          }`}
                        >
                          Persona Natural
                        </Button>
                        <Button
                          type="button"
                          variant={field.value === 'LEGAL' ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => {
                            field.onChange('LEGAL');
                            form.setValue('identificationType', 'RUC', { shouldValidate: true });
                          }}
                          className={`text-xs h-8 ${
                            field.value === 'LEGAL'
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              : 'text-slate-600'
                          }`}
                        >
                          Persona Jurídica (Empresa/Organización)
                        </Button>
                      </div>
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="identificationType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Tipo de Identificación *</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger className="h-9 w-full">
                              <SelectValue placeholder="Seleccione" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="CEDULA">Cédula de Identidad</SelectItem>
                            <SelectItem value="RUC">RUC</SelectItem>
                            <SelectItem value="PASAPORTE">Pasaporte</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="identificationNumber"
                    render={({ field }) => {
                      const selectedIdType = form.watch('identificationType') || 'CEDULA';
                      const valResult = validateIdentification(selectedIdType, field.value, personType);
                      const isComplete =
                        (selectedIdType === 'CEDULA' && field.value.length === 10) ||
                        (selectedIdType === 'RUC' && field.value.length === 13);

                      const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
                        let val = e.target.value;
                        if (selectedIdType === 'CEDULA') {
                          val = val.replace(/\D/g, '').slice(0, 10);
                        } else if (selectedIdType === 'RUC') {
                          val = val.replace(/\D/g, '').slice(0, 13);
                        } else if (selectedIdType === 'PASAPORTE') {
                          val = val.replace(/[^a-zA-Z0-9]/g, '').slice(0, 20);
                        }
                        field.onChange(val);
                      };

                      return (
                        <FormItem>
                          <div className="flex items-center justify-between">
                            <FormLabel className="text-xs font-semibold">Número de Identificación *</FormLabel>
                            {selectedIdType === 'CEDULA' && (
                              <span className="text-[10px] text-slate-400 font-mono">
                                {field.value?.length || 0}/10 dígitos
                              </span>
                            )}
                            {selectedIdType === 'RUC' && (
                              <span className="text-[10px] text-slate-400 font-mono">
                                {field.value?.length || 0}/13 dígitos
                              </span>
                            )}
                          </div>
                          <FormControl>
                            <Input
                              placeholder={
                                selectedIdType === 'CEDULA'
                                  ? '10 dígitos (ej. 1752466951)'
                                  : selectedIdType === 'RUC'
                                  ? '13 dígitos (ej. 1752466951001)'
                                  : 'Pasaporte alfanumérico'
                              }
                              {...field}
                              onChange={handleNumberChange}
                              className={`h-9 font-mono transition-colors ${
                                isComplete && valResult.isValid
                                  ? 'border-emerald-500 focus-visible:ring-emerald-500 bg-emerald-50/20'
                                  : isComplete && !valResult.isValid
                                  ? 'border-rose-500 focus-visible:ring-rose-500 bg-rose-50/20'
                                  : ''
                              }`}
                            />
                          </FormControl>

                          {field.value && field.value.length > 0 && (
                            <div className="mt-1">
                              {isComplete && valResult.isValid && (
                                <div className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 animate-in fade-in">
                                  <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0 text-emerald-500" />
                                  <span>
                                    {selectedIdType} válida
                                    {valResult.province ? ` · Emitida en ${valResult.province}` : ''}
                                  </span>
                                </div>
                              )}
                              {isComplete && !valResult.isValid && (
                                <div className="text-[11px] font-medium text-rose-600 dark:text-rose-400 flex items-center gap-1.5 animate-in fade-in">
                                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 text-rose-500" />
                                  <span>{valResult.error}</span>
                                </div>
                              )}
                              {!isComplete && selectedIdType === 'CEDULA' && (
                                <div className="text-[10px] text-slate-400">
                                  Faltan {10 - field.value.length} dígitos para completar la cédula
                                </div>
                              )}
                              {!isComplete && selectedIdType === 'RUC' && (
                                <div className="text-[10px] text-slate-400">
                                  Faltan {13 - field.value.length} dígitos para completar el RUC
                                </div>
                              )}
                            </div>
                          )}

                          <FormMessage />
                        </FormItem>
                      );
                    }}
                  />
                </div>

                {isLegal ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="lastName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-semibold">Razón Social *</FormLabel>
                            <FormControl>
                              <UppercaseInput
                                placeholder="EJ. AGROEXPORTADORA ANDINA S.A."
                                {...field}
                                className="h-9"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="tradeName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-semibold">Nombre Comercial (Opcional)</FormLabel>
                            <FormControl>
                              <UppercaseInput
                                placeholder="EJ. ANDINA EXPORT"
                                {...field}
                                className="h-9"
                              />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 space-y-3">
                      <p className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                        Representante Legal Acreditado
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <FormField
                          control={form.control}
                          name="firstName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-[11px] font-semibold">
                                Nombres y Apellidos del Representante *
                              </FormLabel>
                              <FormControl>
                                <UppercaseInput
                                  placeholder="EJ. PÉREZ GÓMEZ JUAN CARLOS"
                                  {...field}
                                  className="h-8 text-xs"
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="legalRepresentativeId"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-[11px]">Cédula del Representante</FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="10 dígitos (ej. 1712345678)"
                                  {...field}
                                  maxLength={10}
                                  onChange={(e) => {
                                    const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                                    field.onChange(val);
                                  }}
                                  className="h-8 text-xs font-mono"
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="lastName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">Apellidos *</FormLabel>
                          <FormControl>
                            <UppercaseInput
                              placeholder="Ej. Pérez Gómez"
                              {...field}
                              className="h-9"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="firstName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">Nombres *</FormLabel>
                          <FormControl>
                            <UppercaseInput
                              placeholder="Ej. Edison Javier"
                              {...field}
                              className="h-9"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                )}

                <div className={cn('grid gap-4', isLegal ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-3')}>
                  <FormField
                    control={form.control}
                    name="birthDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">
                          {isLegal ? 'Fecha de Constitución' : 'Fecha de Nacimiento'}
                        </FormLabel>
                        <FormControl>
                          <Input type="date" {...field} className="h-9" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {!isLegal && (
                    <>
                      <FormField
                        control={form.control}
                        name="gender"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-semibold">Género</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value || ''}>
                              <FormControl>
                                <SelectTrigger className="h-9 w-full">
                                  <SelectValue placeholder="Seleccione" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="MASCULINO">Masculino</SelectItem>
                                <SelectItem value="FEMENINO">Femenino</SelectItem>
                                <SelectItem value="OTRO">Otro</SelectItem>
                              </SelectContent>
                            </Select>
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="maritalStatus"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-semibold">Estado Civil</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value || ''}>
                              <FormControl>
                                <SelectTrigger className="h-9 w-full">
                                  <SelectValue placeholder="Seleccione" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="SOLTERO">Soltero/a</SelectItem>
                                <SelectItem value="CASADO">Casado/a</SelectItem>
                                <SelectItem value="UNION_LIBRE">Unión Libre</SelectItem>
                                <SelectItem value="DIVORCIADO">Divorciado/a</SelectItem>
                                <SelectItem value="VIUDO">Viudo/a</SelectItem>
                              </SelectContent>
                            </Select>
                          </FormItem>
                        )}
                      />
                    </>
                  )}
                </div>
              </div>
            )}

            {/* STEP 2: CONTACTO Y DOMICILIO */}
            {currentStep === 2 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <div className="flex items-center justify-between">
                          <FormLabel className="text-xs font-semibold">Celular Principal *</FormLabel>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {field.value?.length || 0}/10 dígitos (09...)
                          </span>
                        </div>
                        <FormControl>
                          <Input
                            placeholder="Ej. 0991234567"
                            {...field}
                            maxLength={10}
                            onChange={(e) => {
                              const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                              field.onChange(val);
                            }}
                            className="h-9 font-mono"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="secondaryPhone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Teléfono Secundario / Convencional</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Ej. 022233444"
                            {...field}
                            maxLength={10}
                            onChange={(e) => {
                              const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                              field.onChange(val);
                            }}
                            className="h-9 font-mono"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-semibold">Correo Electrónico</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="ejemplo@correo.com"
                          {...field}
                          className="h-9 lowercase"
                          onBlur={(e) => {
                            field.onChange(e.target.value.trim().toLowerCase());
                            field.onBlur();
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {(() => {
                  const selectedProvince = form.watch('province') || '';
                  const selectedCity = form.watch('city') || '';
                  const selectedParish = form.watch('parish') || '';

                  const provinceOptions = getEcuadorProvinces();
                  const cantonOptions = getCantonsByProvince(selectedProvince);
                  const parishOptions = getParishesByCanton(selectedProvince, selectedCity);

                  const hasCustomProvince =
                    Boolean(selectedProvince) &&
                    !provinceOptions.some((p) => p.name === selectedProvince);
                  const hasCustomCity =
                    Boolean(selectedCity) &&
                    !cantonOptions.some((c) => c.name === selectedCity);
                  const hasCustomParish =
                    Boolean(selectedParish) &&
                    !parishOptions.some((p) => p.name === selectedParish);

                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <FormField
                        control={form.control}
                        name="province"
                        render={({ field }) => (
                          <FormItem className="min-w-0">
                            <FormLabel className="text-xs font-semibold">Provincia</FormLabel>
                            <Select
                              value={field.value || ''}
                              onValueChange={(newProv) => {
                                field.onChange(newProv);
                                form.setValue('city', '', { shouldValidate: true, shouldDirty: true });
                                form.setValue('parish', '', { shouldValidate: true, shouldDirty: true });
                              }}
                            >
                              <FormControl>
                                <SelectTrigger className="h-9 w-full" aria-label="Provincia">
                                  <SelectValue placeholder="Seleccione provincia" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent className="max-h-60">
                                {hasCustomProvince && (
                                  <SelectItem value={selectedProvince}>
                                    {selectedProvince}
                                  </SelectItem>
                                )}
                                {provinceOptions.map((prov) => (
                                  <SelectItem key={prov.code} value={prov.name}>
                                    {prov.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="city"
                        render={({ field }) => (
                          <FormItem className="min-w-0">
                            <FormLabel className="text-xs font-semibold">Ciudad / Cantón</FormLabel>
                            <Select
                              value={field.value || ''}
                              disabled={!selectedProvince}
                              onValueChange={(newCity) => {
                                field.onChange(newCity);
                                form.setValue('parish', '', { shouldValidate: true, shouldDirty: true });
                              }}
                            >
                              <FormControl>
                                <SelectTrigger className="h-9 w-full" aria-label="Ciudad / Cantón">
                                  <SelectValue
                                    placeholder={
                                      selectedProvince
                                        ? 'Seleccione cantón'
                                        : 'Primero elija provincia'
                                    }
                                  />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent className="max-h-60">
                                {hasCustomCity && (
                                  <SelectItem value={selectedCity}>{selectedCity}</SelectItem>
                                )}
                                {cantonOptions.map((canton) => (
                                  <SelectItem key={canton.code} value={canton.name}>
                                    {canton.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="parish"
                        render={({ field }) => (
                          <FormItem className="min-w-0">
                            <FormLabel className="text-xs font-semibold">Parroquia</FormLabel>
                            <Select
                              value={field.value || ''}
                              disabled={!selectedProvince || !selectedCity}
                              onValueChange={field.onChange}
                            >
                              <FormControl>
                                <SelectTrigger className="h-9 w-full" aria-label="Parroquia">
                                  <SelectValue
                                    placeholder={
                                      selectedCity
                                        ? 'Seleccione parroquia'
                                        : 'Primero elija cantón'
                                    }
                                  />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent className="max-h-60">
                                {hasCustomParish && (
                                  <SelectItem value={selectedParish}>{selectedParish}</SelectItem>
                                )}
                                {parishOptions.map((parish) => (
                                  <SelectItem key={parish.code} value={parish.name}>
                                    {parish.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </FormItem>
                        )}
                      />
                    </div>
                  );
                })()}

                <FormField
                  control={form.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-semibold">Dirección de Domicilio</FormLabel>
                      <FormControl>
                        <UppercaseInput
                          placeholder="Calle Principal y Secundaria, N° de casa"
                          {...field}
                          className="h-9"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="addressReference"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-semibold">Referencia de Ubicación</FormLabel>
                      <FormControl>
                        <UppercaseInput
                          placeholder="Frente a la farmacia / diagonal a la iglesia"
                          {...field}
                          className="h-9"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
            )}

            {currentStep === 3 && (
              <div className="space-y-3">
                {!isLegal && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <FormField
                      control={form.control}
                      name="occupation"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">Ocupación / Cargo</FormLabel>
                          <FormControl>
                            <UppercaseInput
                              placeholder="Ej. Empleado privado / Comerciante"
                              {...field}
                              className="h-9"
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="profession"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">Profesión</FormLabel>
                          <FormControl>
                            <UppercaseInput placeholder="Ej. Ingeniero / Bachiller" {...field} className="h-9" />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {!isLegal && (
                    <FormField
                      control={form.control}
                      name="employerCompany"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">Empresa / Empleador</FormLabel>
                          <FormControl>
                            <UppercaseInput placeholder="Nombre de la empresa o negocio" {...field} className="h-9" />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  )}

                  <FormField
                    control={form.control}
                    name="monthlyIncome"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">
                          {isLegal ? 'Facturación / Ingresos Mensuales Estimados (USD)' : 'Ingresos Mensuales Estimados (USD)'}
                        </FormLabel>
                        <FormControl>
                          <CurrencyInput
                            placeholder="Ej. 1,000.00"
                            name={field.name}
                            ref={field.ref}
                            value={field.value}
                            onValueChange={(val) => field.onChange(val)}
                            onBlur={field.onBlur}
                            className="h-9"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {isLegal && (
                    <FormField
                      control={form.control}
                      name="occupation"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">Giro del Negocio</FormLabel>
                          <FormControl>
                            <UppercaseInput placeholder="EJ. COMERCIALIZACIÓN Y VENTA" {...field} className="h-9" />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  )}
                </div>

                <div className="space-y-3">
                  <FormField
                    control={form.control}
                    name="economicActivity"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">
                          {isLegal ? 'Actividad Económica Principal (SEPS)' : 'Origen Principal de Fondos (SEPS / UAFE)'}
                        </FormLabel>
                        <FormControl>
                          <UppercaseInput
                            placeholder={isLegal ? 'EJ. COMERCIO AL POR MAYOR' : 'EJ. SUELDOS Y SALARIOS'}
                            list="economic-activities-list"
                            title={field.value || undefined}
                            {...field}
                            className="h-9 w-full"
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="workAddress"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">
                          {isLegal ? 'Dirección del Establecimiento' : 'Dirección del Trabajo / Negocio'}
                        </FormLabel>
                        <FormControl>
                          <UppercaseInput
                            placeholder="Calle Principal, Secundaria, N° de local"
                            title={field.value || undefined}
                            {...field}
                            className="h-9 w-full"
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>

                <datalist id="economic-activities-list">
                  <option value="SUELDOS Y SALARIOS / RELACIÓN DE DEPENDENCIA" />
                  <option value="COMERCIO AL POR MAYOR Y MENOR" />
                  <option value="SERVICIOS PROFESIONALES / TÉCNICOS" />
                  <option value="PRODUCCIÓN AGRÍCOLA Y GANADERA" />
                  <option value="CONSTRUCCIÓN Y AFINES" />
                  <option value="TRANSPORTE Y LOGÍSTICA" />
                  <option value="JUBILACIÓN / PENSIONES" />
                  <option value="REMESAS FAMILIARES DEL EXTERIOR" />
                  <option value="ACTIVIDAD COMUNITARIA / ARTESANAL" />
                  <option value="OTRA ACTIVIDAD LÍCITA" />
                </datalist>

                <div className="px-3 py-2 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-800 dark:text-emerald-300 space-y-0.5">
                  <div className="flex items-center gap-1.5 font-bold">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Declaración de Origen Lícito de Fondos (Ley UAFE / SEPS)</span>
                  </div>
                  <p className="text-[10px] text-emerald-700/90 dark:text-emerald-400/90 leading-snug">
                    El socio o su representante certifica que los fondos y aportaciones manejados en la Cooperativa provienen de actividades lícitas y verificables.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 space-y-2">
                  <p className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                    Contacto de Emergencia / Referencia Familiar
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <FormField
                      control={form.control}
                      name="emergencyContactName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-[11px]">Nombres y Apellidos</FormLabel>
                          <FormControl>
                            <UppercaseInput
                              placeholder="Ej. María Gómez"
                              {...field}
                              className="h-9 w-full text-xs"
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="emergencyContactRelationship"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-[11px]">Parentesco</FormLabel>
                          <FormControl>
                            <UppercaseInput
                              placeholder="Ej. Madre / Cónyuge"
                              list="emergency-relationships-list"
                              {...field}
                              className="h-9 w-full text-xs"
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="emergencyContactPhone"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-[11px]">Teléfono</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="Ej. 0988776655"
                              {...field}
                              maxLength={10}
                              onChange={(e) => {
                                const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                                field.onChange(val);
                              }}
                              className="h-9 w-full text-xs font-mono"
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  </div>
                  <datalist id="emergency-relationships-list">
                    <option value="CÓNYUGE" />
                    <option value="MADRE" />
                    <option value="PADRE" />
                    <option value="HIJO/A" />
                    <option value="HERMANO/A" />
                    <option value="ABUELO/A" />
                    <option value="TÍO/A" />
                    <option value="SOBRINO/A" />
                    <option value="NIETO/A" />
                    <option value="AMIGO/A" />
                    <option value="OTRO" />
                  </datalist>
                </div>
              </div>
            )}

            {/* STEP 4: AFILIACIÓN DE SOCIO */}
            {currentStep === 4 && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold">
                      SOC
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                        {client ? 'Expediente Oficial de Socio' : 'Generación Automática de Expediente'}
                      </p>
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                        {client
                          ? `Expediente activo: ${client.memberCode || 'SOC-ACTIVO'}`
                          : 'Al guardar, el sistema asignará el código de socio correlativo oficial (ej. SOC-000101).'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="memberType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Tipo de Socio</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || 'ACTIVO'}>
                          <FormControl>
                            <SelectTrigger className="h-9 w-full">
                              <SelectValue placeholder="Seleccione" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="ACTIVO">Socio Activo</SelectItem>
                            <SelectItem value="FUNDADOR">Socio Fundador</SelectItem>
                            <SelectItem value="HONORARIO">Socio Honorario</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="agency"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Agencia de Registro</FormLabel>
                        <FormControl>
                          <Input {...field} className="h-9" readOnly />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>

                <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200">
                  <p className="font-semibold">Control Contable de Capital Social (Aportaciones)</p>
                  <p className="text-[11px] mt-0.5 text-amber-800/90 dark:text-amber-300/90">
                    Las aportaciones sociales se contabilizan automáticamente al aperturar la Cuenta de Aportaciones ($0.00) y recibir el depósito en efectivo en Ventanilla de Caja.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 space-y-2 text-xs">
                  <span className="font-bold text-slate-800 dark:text-zinc-200 block uppercase text-[10px] tracking-wider">
                    {client ? 'Resumen de Cambios a Guardar' : 'Resumen del Socio a Registrar'}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <span className="text-slate-400 block text-[10px]">
                        {isLegal ? 'Razón Social / Titular:' : 'Socio Titular:'}
                      </span>
                      <span className="font-bold text-slate-900 dark:text-zinc-100">
                        {isLegal
                          ? `${form.watch('lastName')} (Rep: ${form.watch('firstName')})`
                          : `${form.watch('firstName')} ${form.watch('lastName')}`}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Identificación:</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-zinc-100">
                        {form.watch('identificationType')}: ••••{form.watch('identificationNumber')?.slice(-4)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Teléfono Principal:</span>
                      <span className="text-slate-700 dark:text-zinc-300">
                        {form.watch('phone') || 'S/N'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">
                        {isLegal ? 'Actividad / Sector:' : 'Origen de Fondos:'}
                      </span>
                      <span className="font-semibold text-slate-700 dark:text-zinc-300 truncate block">
                        {form.watch('economicActivity') || form.watch('occupation') || 'General'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Domicilio:</span>
                      <span className="text-slate-700 dark:text-zinc-300 truncate block">
                        {[form.watch('city'), form.watch('province')].filter(Boolean).join(', ') || 'No registrado'}
                        {form.watch('parish') ? ` (${form.watch('parish')})` : ''}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            </div>

            <div className="shrink-0 flex items-center justify-between border-t border-slate-100 dark:border-zinc-800 bg-slate-50/40 dark:bg-zinc-900/40 px-6 py-3.5">
              {currentStep > 1 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handlePrevStep}
                  className="gap-1.5 text-xs"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Anterior
                </Button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onOpenChange(false)}
                  className="text-xs"
                >
                  Cancelar
                </Button>

                {currentStep < 4 ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleNextStep}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 text-xs font-semibold"
                  >
                    Siguiente
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                ) : (
                  <>
                    {isEditWithoutChanges && (
                      <span className="hidden sm:inline text-[11px] text-slate-400 mr-1">
                        Sin cambios pendientes
                      </span>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      disabled={isLoading || isEditWithoutChanges}
                      title={
                        isEditWithoutChanges
                          ? 'No hay cambios pendientes por guardar'
                          : undefined
                      }
                      onClick={() => {
                        void form.handleSubmit(onFormSubmit, onInvalidSubmit)();
                      }}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 text-xs font-semibold shadow-xs disabled:opacity-50"
                    >
                      {isLoading ? 'Guardando...' : client ? 'Guardar Cambios' : 'Registrar Socio'}
                    </Button>
                  </>
                )}
              </div>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
