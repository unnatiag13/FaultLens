import React, { memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import {
  Server,
  Database,
  Network,
  Cpu,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Radio
} from 'lucide-react';

function ServiceNodeComponent({ data, selected }) {
  const {
    label,
    serviceType,
    status = 'healthy',
    port,
    responseTime,
    errorRate,
    isTarget,
    isAffected,
  } = data;

  const getStatusConfig = () => {
    switch (status) {
      case 'critical':
      case 'failed':
        return {
          bg: 'bg-rose-50/95',
          border: 'border-rose-400',
          text: 'text-rose-900',
          badgeBg: 'bg-rose-100',
          badgeText: 'text-rose-700',
          icon: <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />,
          dot: 'bg-rose-500',
          ring: 'ring-2 ring-rose-400/30 shadow-lg shadow-rose-500/10',
          label: data.statusLabel || 'FAILED',
        };
      case 'degraded':
      case 'warning':
        return {
          bg: 'bg-orange-50/95',
          border: 'border-orange-300',
          text: 'text-orange-950',
          badgeBg: 'bg-orange-100',
          badgeText: 'text-orange-700',
          icon: <AlertTriangle className="w-3.5 h-3.5 text-brand-primary shrink-0" />,
          dot: 'bg-brand-primary',
          ring: 'ring-2 ring-brand-primary/25 shadow-lg shadow-brand-primary/10',
          label: data.statusLabel || 'DEGRADED',
        };
      case 'healthy':
      default:
        return {
          bg: 'bg-white/95',
          border: 'border-stone-200',
          text: 'text-stone-800',
          badgeBg: 'bg-emerald-50',
          badgeText: 'text-emerald-700',
          icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />,
          dot: 'bg-emerald-500',
          ring: 'shadow-card',
          label: data.statusLabel || 'HEALTHY',
        };
    }
  };

  const statusConfig = getStatusConfig();

  const getServiceIcon = () => {
    switch (serviceType?.toLowerCase()) {
      case 'gateway':
        return <Network className="w-4 h-4 text-brand-primary" />;
      case 'database':
        return <Database className="w-4 h-4 text-amber-500" />;
      case 'worker':
        return <Cpu className="w-4 h-4 text-teal-600" />;
      default:
        return <Server className="w-4 h-4 text-stone-500" />;
    }
  };

  return (
    <div
      className={`relative min-w-[210px] rounded-2xl border backdrop-blur-md transition-all duration-200 select-none ${
        statusConfig.bg
      } ${statusConfig.border} ${statusConfig.ring} ${
        selected
          ? 'ring-2 ring-brand-primary scale-[1.02] shadow-glow-primary'
          : ''
      }`}
    >
      {/* Top Handle */}
      <Handle
        type="target"
        position={Position.Top}
        className="!w-2.5 !h-2.5 !bg-stone-400 !border-2 !border-white -top-1.5"
      />

      {/* Target Badge */}
      {isTarget && (
        <div
          className={`absolute -top-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full text-white text-[10px] font-bold tracking-wider uppercase flex items-center gap-1 shadow-md ${
            data.recovered
              ? 'bg-emerald-600 border border-emerald-400/40'
              : 'bg-rose-600 animate-pulse border border-rose-400/50'
          }`}
        >
          <Radio className="w-2.5 h-2.5" />
          <span>{data.recovered ? 'FAULT TARGET (RECOVERED)' : 'FAULT TARGET'}</span>
        </div>
      )}

      {/* Cascading Delays Badge */}
      {!isTarget && isAffected && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-brand-primary text-white text-[9px] font-bold tracking-wider uppercase flex items-center gap-1 shadow-md border border-orange-300">
          <AlertTriangle className="w-2.5 h-2.5" />
          <span>CASCADING DELAYS</span>
        </div>
      )}

      {/* Node Header */}
      <div className="p-3 border-b border-stone-200/70 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-lg bg-stone-50 border border-stone-200 flex items-center justify-center shrink-0">
            {getServiceIcon()}
          </div>
          <div className="min-w-0">
            <h4 className="text-xs font-semibold text-stone-800 truncate">{label}</h4>
            <p className="text-[10px] text-stone-400 font-mono">{serviceType} {port ? `:${port}` : ''}</p>
          </div>
        </div>

        {/* Status Badge */}
        <div className={`px-1.5 py-0.5 rounded-md flex items-center gap-1 text-[10px] font-mono font-medium ${statusConfig.badgeBg} ${statusConfig.badgeText} border border-current/15`}>
          <span className={`w-1.5 h-1.5 rounded-full ${statusConfig.dot}`} />
          <span>{statusConfig.label}</span>
        </div>
      </div>

      {/* Node Metrics */}
      <div className="px-3 py-2 grid grid-cols-2 gap-2 text-[10px] font-mono bg-stone-50/70 rounded-b-2xl">
        <div>
          <span className="text-stone-400 block">Latency</span>
          <span className={`font-semibold ${status === 'critical' ? 'text-rose-600' : status === 'degraded' ? 'text-orange-600' : 'text-stone-700'}`}>
            {responseTime || '18ms'}
          </span>
        </div>
        <div>
          <span className="text-stone-400 block">Error Rate</span>
          <span className={`font-semibold ${status === 'critical' ? 'text-rose-600' : status === 'degraded' ? 'text-orange-600' : 'text-emerald-600'}`}>
            {errorRate || '0.0%'}
          </span>
        </div>
      </div>

      {/* Bottom Handle */}
      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-2.5 !h-2.5 !bg-stone-400 !border-2 !border-white -bottom-1.5"
      />
    </div>
  );
}

export const ServiceNode = memo(ServiceNodeComponent);
