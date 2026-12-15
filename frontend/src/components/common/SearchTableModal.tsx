import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Loader2, Search } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface SearchTableColumn<T> {
  key: string;
  header: string;
  widthClass?: string;
  align?: 'left' | 'center' | 'right';
  filterKey?: string;
  filterPlaceholder?: string;
  render: (row: T) => ReactNode;
}

export interface SearchTableModalProps<T> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  columns: SearchTableColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  selectedKey?: string;
  total: number;
  page: number;
  totalPages: number;
  isLoading?: boolean;
  emptyMessage?: string;
  filters: Record<string, string>;
  onFilterChange: (key: string, value: string) => void;
  onPageChange: (page: number) => void;
  onSearch?: () => void;
  onSelect: (row: T) => void;
}

export function SearchTableModal<T>({
  open,
  onOpenChange,
  title,
  subtitle,
  columns,
  rows,
  getRowKey,
  selectedKey,
  total,
  page,
  totalPages,
  isLoading = false,
  emptyMessage = 'No se encontraron registros con los filtros aplicados.',
  filters,
  onFilterChange,
  onPageChange,
  onSearch,
  onSelect,
}: SearchTableModalProps<T>) {
  const safeTotalPages = Math.max(1, totalPages);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl p-0 overflow-hidden gap-0">
        <DialogHeader className="px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 pr-12">
          <DialogTitle className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            {title}
          </DialogTitle>
        </DialogHeader>

        <div className="p-5 space-y-3">
          {/* Top toolbar: centered subtitle + search & pagination controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="text-xs text-slate-500 dark:text-zinc-400">
              {total} {total === 1 ? 'registro' : 'registros'} • Página {page} de{' '}
              {safeTotalPages}
            </div>

            {subtitle && (
              <div className="text-sm font-semibold text-slate-800 dark:text-zinc-200 text-center">
                {subtitle}
              </div>
            )}

            <div className="flex items-center justify-end gap-1.5">
              <Button
                type="button"
                size="icon"
                variant="default"
                className="h-8 w-8 rounded-full bg-slate-800 hover:bg-slate-700 text-white dark:bg-emerald-600 dark:hover:bg-emerald-700"
                onClick={() => onSearch?.()}
                disabled={isLoading}
                title="Buscar"
              >
                {isLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Search className="w-3.5 h-3.5" />
                )}
              </Button>
              <Button
                type="button"
                size="icon"
                variant="default"
                className="h-8 w-8 rounded-full bg-slate-800 hover:bg-slate-700 text-white disabled:opacity-40"
                onClick={() => onPageChange(Math.max(1, page - 1))}
                disabled={isLoading || page <= 1}
                title="Página anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="default"
                className="h-8 w-8 rounded-full bg-slate-800 hover:bg-slate-700 text-white disabled:opacity-40"
                onClick={() => onPageChange(Math.min(safeTotalPages, page + 1))}
                disabled={isLoading || page >= safeTotalPages}
                title="Página siguiente"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Table */}
          <div className="border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto max-h-[55vh] overflow-y-auto">
              <table className="w-full text-sm border-collapse">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-slate-800 text-white">
                    {columns.map((col) => (
                      <th
                        key={col.key}
                        className={cn(
                          'px-3 py-2.5 text-xs font-semibold tracking-wide',
                          col.align === 'right'
                            ? 'text-right'
                            : col.align === 'center'
                              ? 'text-center'
                              : 'text-left',
                          col.widthClass,
                        )}
                      >
                        {col.header}
                      </th>
                    ))}
                  </tr>
                  <tr className="bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800">
                    {columns.map((col) => (
                      <td key={`${col.key}-filter`} className="px-2 py-2">
                        {col.filterKey ? (
                          <Input
                            value={filters[col.filterKey] ?? ''}
                            onChange={(e) =>
                              onFilterChange(col.filterKey!, e.target.value)
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                onSearch?.();
                              }
                            }}
                            placeholder={col.filterPlaceholder ?? 'Filtro'}
                            className="h-8 text-xs rounded-md"
                          />
                        ) : null}
                      </td>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {isLoading && rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={columns.length}
                        className="px-4 py-10 text-center text-xs text-slate-500"
                      >
                        <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-slate-400" />
                        Buscando registros...
                      </td>
                    </tr>
                  ) : rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={columns.length}
                        className="px-4 py-10 text-center text-xs text-slate-500"
                      >
                        {emptyMessage}
                      </td>
                    </tr>
                  ) : (
                    rows.map((row, idx) => {
                      const rowKey = getRowKey(row);
                      const isSelected = selectedKey === rowKey;
                      return (
                        <tr
                          key={rowKey}
                          onClick={() => {
                            onSelect(row);
                            onOpenChange(false);
                          }}
                          className={cn(
                            'cursor-pointer transition-colors',
                            isSelected
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-medium'
                              : idx % 2 === 1
                                ? 'bg-slate-50/80 dark:bg-zinc-900/60 hover:bg-sky-50/80 dark:hover:bg-zinc-800'
                                : 'bg-white dark:bg-zinc-950 hover:bg-sky-50/80 dark:hover:bg-zinc-800',
                          )}
                        >
                          {columns.map((col) => (
                            <td
                              key={`${rowKey}-${col.key}`}
                              className={cn(
                                'px-3 py-2 text-xs',
                                col.align === 'right'
                                  ? 'text-right'
                                  : col.align === 'center'
                                    ? 'text-center'
                                    : 'text-left',
                              )}
                            >
                              {col.render(row)}
                            </td>
                          ))}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
