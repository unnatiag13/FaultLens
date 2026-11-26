import React from 'react';
import { Loader2 } from 'lucide-react';

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled = false,
  icon: Icon,
  className = '',
  type = 'button',
  onClick,
  ...props
}) {
  const baseStyles = 'inline-flex items-center justify-center font-medium rounded-xl transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-white disabled:opacity-50 disabled:cursor-not-allowed select-none active:scale-[0.98]';

  const sizeStyles = {
    sm: 'text-xs px-3 py-1.5 gap-1.5',
    md: 'text-sm px-4 py-2.5 gap-2',
    lg: 'text-base px-5 py-3 gap-2.5',
  };

  const variantStyles = {
    primary:   'bg-gradient-to-r from-brand-primary to-amber-500 hover:from-brand-primaryHover hover:to-amber-400 text-white shadow-md shadow-brand-primary/20 border border-brand-primary/20 focus:ring-brand-primary',
    secondary: 'bg-white hover:bg-stone-50 text-stone-700 border border-stone-200 shadow-sm focus:ring-stone-300',
    danger:    'bg-rose-500 hover:bg-rose-600 text-white shadow-sm border border-rose-400/20 focus:ring-rose-400',
    outline:   'bg-transparent hover:bg-stone-50 text-stone-600 border border-stone-200 focus:ring-stone-300',
    ghost:     'bg-transparent hover:bg-stone-100 text-stone-600 hover:text-stone-900 border-transparent focus:ring-stone-300',
    ai:        'bg-gradient-to-r from-brand-primary to-amber-500 hover:from-brand-primaryHover hover:to-amber-400 text-white border border-brand-primary/20 shadow-md shadow-brand-primary/15 focus:ring-brand-primary',
    cyan:      'bg-gradient-to-r from-teal-500 to-teal-600 hover:from-teal-600 hover:to-teal-700 text-white border border-teal-500/20 shadow-md shadow-teal-500/15 focus:ring-teal-500',
  };

  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      onClick={onClick}
      className={`${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
      ) : (
        Icon && <Icon className="w-4 h-4 shrink-0" />
      )}
      <span>{children}</span>
    </button>
  );
}
