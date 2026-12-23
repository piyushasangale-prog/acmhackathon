import React from 'react';
import { Icon } from './Icon';

export type BadgeVariant = 'status' | 'neutral' | 'allergy';

interface BadgeProps {
  variant?: BadgeVariant;
  icon?: string;
  children: React.ReactNode;
  className?: string;
}

const badgeClasses: Record<BadgeVariant, string> = {
  status:
    'bg-light-primary-container text-light-on-primary-container border border-light-outline-variant',
  neutral:
    'bg-light-surface-container text-light-on-surface-variant border border-light-outline-variant',
  allergy:
    'bg-light-error-container text-light-on-error-container border border-light-error',
};

export function Badge({
  variant = 'neutral',
  icon,
  children,
  className = '',
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded font-label text-label-sm whitespace-nowrap ${badgeClasses[variant]} ${className}`}
    >
      {icon && (
        <Icon
          name={icon}
          size={14}
          className={variant === 'allergy' ? 'text-light-error' : ''}
        />
      )}
      {children}
    </span>
  );
}
