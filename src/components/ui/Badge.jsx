import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Clock, HelpCircle, Activity, Sparkles } from 'lucide-react';

export function Badge({
  variant = 'neutral',
  children,
  size = 'md',
  showIcon = true,
  className = '',
}) {
  const sizeStyles = {
    sm: 'text-[11px] px-2 py-0.5 gap-1',
    md: 'text-xs px-2.5 py-1 gap-1.5',
    lg: 'text-sm px-3 py-1.5 gap-1.5',
  };

  const iconSizes = {
    sm: 'w-3 h-3',
    md: 'w-3.5 h-3.5',
    lg: 'w-4 h-4',
  };

  const getVariantDetails = () => {
    switch (variant.toLowerCase()) {
      case 'healthy':
      case 'operational':
      case 'completed':
      case 'success':
        return {
          classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          icon: <CheckCircle2 className={`${iconSizes[size]} text-emerald-500 shrink-0`} />,
        };
      case 'degraded':
      case 'warning':
      case 'warn':
        return {
          classes: 'bg-amber-50 text-amber-700 border-amber-200',
          icon: <AlertTriangle className={`${iconSizes[size]} text-amber-500 shrink-0`} />,
        };
      case 'critical':
      case 'failed':
      case 'error':
        return {
          classes: 'bg-rose-50 text-rose-700 border-rose-200',
          icon: <XCircle className={`${iconSizes[size]} text-rose-500 shrink-0`} />,
        };
      case 'running':
      case 'active':
        return {
          classes: 'bg-orange-50 text-orange-700 border-orange-200',
          icon: <Activity className={`${iconSizes[size]} text-brand-primary shrink-0 animate-pulse`} />,
        };
      case 'ai':
        return {
          classes: 'bg-amber-50 text-amber-700 border-amber-200',
          icon: <Sparkles className={`${iconSizes[size]} text-amber-500 shrink-0`} />,
        };
      case 'info':
        return {
          classes: 'bg-stone-100 text-stone-600 border-stone-200',
          icon: <Clock className={`${iconSizes[size]} text-brand-teal shrink-0`} />,
        };
      case 'neutral':
      default:
        return {
          classes: 'bg-stone-100 text-stone-600 border-stone-200',
          icon: <HelpCircle className={`${iconSizes[size]} text-stone-400 shrink-0`} />,
        };
    }
  };

  const details = getVariantDetails();

  return (
    <span
      className={`inline-flex items-center font-medium border rounded-full select-none ${details.classes} ${sizeStyles[size]} ${className}`}
    >
      {showIcon && details.icon}
      <span>{children}</span>
    </span>
  );
}
