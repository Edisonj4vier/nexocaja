import {
  BookOpen,
  FileSpreadsheet,
  GitBranch,
  Layers,
  Scale,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

const plannedCapabilities = [
  {
    title: 'Plan de Cuentas (CUC / SEPS)',
    description:
      'Catálogo jerárquico de cuentas de Activo, Pasivo, Patrimonio, Ingresos y Gastos adaptado para caja comunal.',
    icon: GitBranch,
    iconBg: 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600',
  },
  {
    title: 'Libro Diario y Asientos Contables',
    description:
      'Registro de asientos de partida doble (Debe = Haber), numeración correlativa y anulación por contra-asiento.',
    icon: BookOpen,
    iconBg: 'bg-teal-50 dark:bg-teal-950/70 text-teal-600',
  },
  {
    title: 'Libro Mayor',
    description:
      'Consulta de movimientos y saldo acumulado por cuenta contable en cualquier rango de fechas.',
    icon: Layers,
    iconBg: 'bg-blue-50 dark:bg-blue-950/70 text-blue-600',
  },
  {
    title: 'Balance de Comprobación',
    description:
      'Resumen de sumas y saldos con verificación automática de cuadre y exportación a Excel y PDF.',
    icon: Scale,
    iconBg: 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600',
  },
  {
    title: 'Integración con Ahorro y Aportaciones',
    description:
      'Separación contable entre Ahorro Capital de Trabajo (Pasivo) y Certificados de Aportación (Patrimonio).',
    icon: CheckCircle2,
    iconBg: 'bg-amber-50 dark:bg-amber-950/70 text-amber-600',
  },
  {
    title: 'Estados Financieros',
    description:
      'Generación resumida de Balance General y Estado de Resultados para seguimiento y auditoría.',
    icon: FileSpreadsheet,
    iconBg: 'bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200',
  },
];

export default function AccountingPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
              Contabilidad
            </h1>
            <Badge
              variant="outline"
              className="gap-1 border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-400"
            >
              <Clock className="w-3 h-3" />
              Próximamente
            </Badge>
          </div>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
            Módulo contable institucional en preparación para Siete Colinas · Caja Comunal.
          </p>
        </div>
      </div>

      <Card className="border-emerald-200/70 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20">
        <CardContent className="p-5 flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Módulo informativo en etapa de planificación
            </h2>
            <p className="text-sm text-slate-600 dark:text-zinc-400 leading-relaxed">
              Esta sección concentrará la gestión contable de partida doble, el catálogo
              de cuentas y los reportes financieros. Actualmente se encuentra disponible
              únicamente como vista informativa mientras se define el alcance final.
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {plannedCapabilities.map((item) => {
          const Icon = item.icon;
          return (
            <Card
              key={item.title}
              className="border-slate-200/80 dark:border-zinc-800"
            >
              <CardHeader className="pb-2 flex flex-row items-center gap-3 space-y-0">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${item.iconBg}`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <CardTitle className="text-sm font-semibold text-slate-900 dark:text-zinc-100 leading-snug">
                  {item.title}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
                  {item.description}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
