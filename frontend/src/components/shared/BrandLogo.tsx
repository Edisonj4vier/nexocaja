import { cn } from '@/lib/utils';
import { BRAND_NAME, BRAND_SUBTITLE } from '@/lib/brand';

export interface BrandLogoProps {
  variant?: 'icon' | 'horizontal' | 'stacked';
  size?: 'sm' | 'md' | 'lg';
  showSubtitle?: boolean;
  className?: string;
}

const ICON_SIZES = {
  sm: 'h-6 w-auto',
  md: 'h-8 w-auto',
  lg: 'h-12 w-auto',
};

const TITLE_SIZES = {
  sm: 'text-sm',
  md: 'text-lg',
  lg: 'text-2xl',
};

const SUBTITLE_SIZES = {
  sm: 'text-[8px] tracking-[0.2em]',
  md: 'text-[9px] tracking-[0.24em]',
  lg: 'text-[11px] tracking-[0.28em]',
};

export function SieteColinasMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 62"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0', className)}
      aria-hidden="true"
    >
      {/* Left coral-red arch */}
      <path
        d="M14 40L32 22C42 12 56 12 66 22"
        stroke="#F4435C"
        strokeWidth="15"
        strokeLinecap="butt"
        strokeLinejoin="round"
      />
      {/* Right yellow-gold arch */}
      <path
        d="M54 22C64 12 78 12 88 22L106 40"
        stroke="#FFCC00"
        strokeWidth="15"
        strokeLinecap="butt"
        strokeLinejoin="round"
      />
      {/* Center interlocking emerald-green hills */}
      <path
        d="M36 52L60 28L84 52"
        stroke="#0AC958"
        strokeWidth="15"
        strokeLinecap="butt"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

export function BrandLogo({
  variant = 'horizontal',
  size = 'md',
  showSubtitle = true,
  className,
}: BrandLogoProps) {
  if (variant === 'icon') {
    return <SieteColinasMark className={cn(ICON_SIZES[size], className)} />;
  }

  if (variant === 'stacked') {
    return (
      <div className={cn('flex flex-col items-center text-center gap-1.5', className)}>
        <SieteColinasMark className={ICON_SIZES[size]} />
        <div className="leading-none">
          <div
            className={cn(
              'font-extrabold uppercase tracking-wide text-slate-800 dark:text-zinc-100',
              TITLE_SIZES[size],
            )}
          >
            {BRAND_NAME}
          </div>
          {showSubtitle && (
            <div
              className={cn(
                'mt-1 font-semibold uppercase text-slate-600 dark:text-zinc-400',
                SUBTITLE_SIZES[size],
              )}
            >
              {BRAND_SUBTITLE}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <SieteColinasMark className={ICON_SIZES[size]} />
      <div className="leading-none">
        <div
          className={cn(
            'font-extrabold uppercase tracking-wide text-slate-800 dark:text-zinc-100',
            TITLE_SIZES[size],
          )}
        >
          {BRAND_NAME}
        </div>
        {showSubtitle && (
          <div
            className={cn(
              'mt-0.5 font-semibold uppercase text-slate-500 dark:text-zinc-400',
              SUBTITLE_SIZES[size],
            )}
          >
            {BRAND_SUBTITLE}
          </div>
        )}
      </div>
    </div>
  );
}
