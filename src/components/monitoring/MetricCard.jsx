import React from 'react';
import { ArrowUpRight, ArrowDownRight, Activity } from 'lucide-react';

export function MetricCard({
  title,
  value,
  change,
  isIncreaseGood = false,
  unit = '',
  icon: Icon = Activity,
  status = 'neutral',
  subtitle,
}) {
  const getStatusColor = () => {
    if (status === 'critical') return 'text-rose-500';
    if (status === 'warning') return 'text-amber-500';
    if (status === 'healthy') return 'text-emerald-500';
    return 'text-stone-800';
  };

  const isIncrease = change && change.startsWith('+');
  const isGood = isIncrease ? isIncreaseGood : !isIncreaseGood;

  return (
    <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-card relative overflow-hidden">
      <div className="flex items-center justify-between text-stone-400 mb-2">
        <span className="text-xs font-medium text-stone-500">{title}</span>
        <div className="w-6 h-6 rounded-lg bg-stone-50 border border-stone-200 flex items-center justify-center text-stone-400">
          <Icon className="w-3.5 h-3.5" />
        </div>
      </div>

      <div className="flex items-baseline gap-2">
        <span className={`text-2xl font-bold font-mono tracking-tight ${getStatusColor()}`}>
          {value}
        </span>
        {unit && <span className="text-xs text-stone-400 font-mono">{unit}</span>}
      </div>

      <div className="flex items-center justify-between mt-2 pt-2 border-t border-stone-100 text-[11px]">
        {change ? (
          <span className={`flex items-center gap-0.5 font-mono ${isGood ? 'text-emerald-500' : 'text-rose-500'}`}>
            {isIncrease ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
            {change}
          </span>
        ) : (
          <span className="text-stone-400 font-mono">Stable</span>
        )}
        {subtitle && <span className="text-stone-400 text-[10px] truncate">{subtitle}</span>}
      </div>
    </div>
  );
}
