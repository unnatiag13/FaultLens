import React from 'react';
import { ArrowDown, AlertTriangle, XCircle, Users, Activity } from 'lucide-react';
import { Badge } from '../ui/Badge';

export function ImpactPropagationFlow({ propagationPath = [] }) {
  return (
    <div className="flex flex-col items-center space-y-3 py-4 max-w-lg mx-auto">
      {propagationPath.map((step, idx) => {
        let borderClass = 'border-stone-200 bg-white shadow-card';
        let badgeVariant = 'neutral';
        let icon = <Activity className="w-4 h-4 text-stone-400" />;

        if (step.status === 'critical') {
          borderClass = 'border-rose-300 bg-rose-50/70 shadow-card';
          badgeVariant = 'critical';
          icon = <XCircle className="w-4 h-4 text-rose-500" />;
        } else if (step.status === 'degraded') {
          borderClass = 'border-orange-300 bg-orange-50/70 shadow-card';
          badgeVariant = 'degraded';
          icon = <AlertTriangle className="w-4 h-4 text-brand-primary" />;
        } else if (step.status === 'warning') {
          borderClass = 'border-amber-300 bg-amber-50/70 shadow-card';
          badgeVariant = 'degraded';
          icon = <AlertTriangle className="w-4 h-4 text-amber-500" />;
        }

        if (step.id === 'user-requests') {
          icon = <Users className="w-4 h-4 text-rose-500" />;
        }

        return (
          <React.Fragment key={step.id}>
            <div className={`w-full p-4 rounded-2xl border ${borderClass} transition-all duration-200`}>
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-white border border-stone-200 shadow-sm">
                    {icon}
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-stone-800">{step.name}</h4>
                    <p className="text-[10px] text-stone-500 font-mono">{step.role}</p>
                  </div>
                </div>
                <Badge variant={badgeVariant} size="sm">
                  {step.status.toUpperCase()}
                </Badge>
              </div>
              <p className="text-xs text-stone-600 font-mono mt-2 pt-2 border-t border-stone-200/70">
                Impact: <span className="font-semibold text-stone-800">{step.impact}</span>
              </p>
            </div>

            {idx < propagationPath.length - 1 && (
              <div className="flex flex-col items-center text-stone-400 py-0.5">
                <div className="w-0.5 h-4 bg-gradient-to-b from-stone-300 to-rose-400" />
                <ArrowDown className="w-4 h-4 text-rose-500 animate-bounce my-0.5" />
                <div className="w-0.5 h-4 bg-gradient-to-b from-rose-400 to-stone-300" />
              </div>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}
