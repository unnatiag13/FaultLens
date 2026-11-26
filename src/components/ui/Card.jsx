import React from 'react';

export function Card({ children, className = '', hover = false, onClick, ...props }) {
  const hoverStyles = hover
    ? 'hover:border-stone-300 hover:shadow-card-hover transition-all duration-200 cursor-pointer'
    : '';

  return (
    <div
      onClick={onClick}
      className={`bg-white border border-stone-200 rounded-2xl shadow-card overflow-hidden ${hoverStyles} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ children, className = '', action }) {
  return (
    <div className={`p-5 pb-3 border-b border-stone-100 flex items-center justify-between gap-4 ${className}`}>
      <div className="min-w-0 flex-1">{children}</div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function CardTitle({ children, className = '' }) {
  return (
    <h3 className={`text-base font-semibold text-stone-800 tracking-tight ${className}`}>
      {children}
    </h3>
  );
}

export function CardDescription({ children, className = '' }) {
  return (
    <p className={`text-xs text-stone-500 mt-1 leading-relaxed ${className}`}>
      {children}
    </p>
  );
}

export function CardContent({ children, className = '' }) {
  return (
    <div className={`p-5 ${className}`}>
      {children}
    </div>
  );
}

export function CardFooter({ children, className = '' }) {
  return (
    <div className={`p-4 bg-stone-50 border-t border-stone-100 flex items-center justify-between gap-3 text-xs text-stone-500 ${className}`}>
      {children}
    </div>
  );
}
