import { useApp } from '../../context/AppContext';
import { Icon } from './Icon';

export function ToastContainer() {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none no-print"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => {
        const style =
          toast.variant === 'error'
            ? 'bg-light-error-container border-light-error text-light-on-error-container'
            : toast.variant === 'success'
            ? 'bg-light-primary-container border-light-primary text-light-on-primary-container'
            : 'bg-light-surface-container-lowest border-light-outline text-light-on-surface';
        const iconName =
          toast.variant === 'error'
            ? 'error'
            : toast.variant === 'success'
            ? 'check_circle'
            : 'info';
        const iconColor =
          toast.variant === 'error' ? 'text-light-error' : 'text-light-primary';

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded border ${style}`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Icon name={iconName} size={18} className={iconColor} />
              <p className="font-label text-label-md text-left break-words">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="p-0.5 rounded hover:bg-black/5 shrink-0"
            >
              <Icon name="close" size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
