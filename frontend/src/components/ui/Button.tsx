import type { ButtonHTMLAttributes } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';
export type ButtonSize = 'md' | 'sm';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconClass?: string;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-hover',
  secondary: 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
  ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
  destructive: 'text-rose-700 hover:bg-rose-50',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  md: 'h-10 px-4 rounded-lg text-sm',
  sm: 'h-9 px-3 rounded-md text-xs',
};

export function Button({
  variant = 'primary',
  size = 'md',
  iconClass,
  disabled,
  className = '',
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  const classes = [
    'inline-flex items-center justify-center gap-2 font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-brand-line',
    SIZE_CLASSES[size],
    VARIANT_CLASSES[variant],
    disabled ? 'opacity-50 cursor-not-allowed' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button type={type} disabled={disabled} className={classes} {...rest}>
      {iconClass ? <i className={`${iconClass} ${size === 'sm' ? 'text-xs' : 'text-sm'}`} aria-hidden="true" /> : null}
      {children}
    </button>
  );
}
