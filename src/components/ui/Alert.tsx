import React from 'react';
import { Icon } from './Icon';

export type AlertVariant = 'allergy' | 'success' | 'info';

interface AlertProps {
  variant: AlertVariant;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  compact?: boolean;
}

const alertStyles: Record<AlertVariant, { wrap: string; icon: string; iconColor: string; role: 'alert' | 'status' }> = {
  allergy: {
    wrap: 'bg-light-error-container border border-light-error text-light-on-error-container',
    icon: 'warning',
    iconColor: 'text-light-error',
    role: 'alert',
  },
  success: {
    wrap: 'bg-light-primary-container border border-light-primary text-light-on-primary-container',
    icon: 'check_circle',
    iconColor: 'text-light-primary',
    role: 'status',
  },
  info: {
    wrap: 'bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant',
    icon: 'info',
    iconColor: 'text-light-primary',
    role: 'status',
  },
};

export function Alert({
  variant,
  children,
  action,
  className = '',
  compact = false,
}: AlertProps) {
  const cfg = alertStyles[variant];
  return (
    <div
      role={cfg.role}
      className={`flex flex-wrap items-center justify-between gap-3 rounded ${compact ? 'px-3 py-2' : 'px-4 py-3'} ${cfg.wrap} ${className}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <Icon name={cfg.icon} size={compact ? 18 : 20} className={cfg.iconColor} />
        <div className="min-w-0">{children}</div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
