import React from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'destructive' | 'ghost' | 'soft';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-light-primary text-light-on-primary border border-light-primary hover:bg-light-on-primary-container hover:border-light-on-primary-container disabled:opacity-60 disabled:cursor-not-allowed',
  secondary:
    'bg-light-surface-container-lowest text-light-primary border border-light-outline-variant hover:bg-light-primary-container hover:border-light-primary disabled:opacity-60 disabled:cursor-not-allowed',
  soft: 'bg-light-primary-container text-light-on-primary-container border border-light-outline-variant hover:border-light-primary disabled:opacity-60 disabled:cursor-not-allowed',
  destructive:
    'bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low disabled:opacity-60 disabled:cursor-not-allowed',
  ghost:
    'bg-transparent text-light-on-surface-variant border border-transparent hover:bg-light-surface-container-low hover:text-light-on-surface disabled:opacity-60 disabled:cursor-not-allowed',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-label-sm gap-1.5',
  md: 'px-4 py-2 text-label-lg gap-2',
  lg: 'px-5 py-2.5 text-label-lg gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  className = '',
  disabled,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center rounded font-label transition-colors duration-state-change ease-state-change whitespace-nowrap ${variantClasses[variant]} ${sizeClasses[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {loading && (
        <span
          className="inline-block w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin shrink-0"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}
