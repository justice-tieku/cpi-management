import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Unable to load dashboard',
  message = 'The church data could not be loaded from the server.',
  onRetry,
  retryLabel = 'Try again',
  className = ''
}) => {
  return (
    <div
      className={`max-w-md mx-auto p-6 text-center rounded-xl border border-danger/30 bg-danger/10 shadow-sm ${className}`
    }
    role="alert"
  >
    <div className="w-10 h-10 mx-auto mb-3 rounded-full bg-danger/20 flex items-center justify-center text-danger">
      <AlertTriangle className="w-5 h-5" />
    </div>
    <h3 className="text-base font-bold text-primary">{title}</h3>
    <p className="mt-2 text-sm text-secondary">{message}</p>
    {onRetry ? (
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-brand text-brand font-semibold hover:bg-brand hover:text-primary transition-colors"
      >
        <RefreshCw className="w-4 h-4" />
        {retryLabel}
      </button>
    ) : null}
  </div>
);
};

export default ErrorState;
