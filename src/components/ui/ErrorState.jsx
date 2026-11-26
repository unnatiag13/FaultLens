import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from './Button';

export function ErrorState({
  title = 'Unable to load data',
  message = 'An unexpected error occurred while communicating with the service endpoint. Please retry.',
  onRetry,
  className = '',
}) {
  return (
    <div className={`flex flex-col items-center justify-center p-10 text-center bg-rose-50 border border-rose-200 rounded-2xl ${className}`}>
      <div className="w-12 h-12 rounded-xl bg-rose-100 border border-rose-200 flex items-center justify-center text-rose-500 mb-4">
        <AlertTriangle className="w-6 h-6" />
      </div>
      <h3 className="text-sm font-semibold text-rose-700">{title}</h3>
      <p className="text-xs text-rose-500 max-w-sm mt-1 mb-5 leading-relaxed font-mono">
        {message}
      </p>
      {onRetry && (
        <Button variant="secondary" size="sm" icon={RotateCcw} onClick={onRetry}>
          Retry Connection
        </Button>
      )}
    </div>
  );
}
