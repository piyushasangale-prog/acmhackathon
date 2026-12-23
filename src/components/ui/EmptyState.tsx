interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      className={`bg-light-surface-container-lowest border border-light-outline-variant rounded flex flex-col items-start gap-2 text-left ${
        compact ? 'p-4' : 'p-8'
      }`}
    >
      <p className="font-title text-title-md text-light-on-surface">{title}</p>
      <p className="font-body text-body-md text-light-on-surface-variant">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-1 px-3.5 py-1.5 rounded bg-light-primary-container text-light-on-primary-container border border-light-outline-variant font-label text-label-md hover:border-light-primary transition-colors duration-state-change"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
