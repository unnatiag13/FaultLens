import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

export function MetricChart({
  data = [],
  dataKey = 'errorRate',
  title = 'Metric Trend',
  strokeColor = '#E8773A',
  fillColor = 'rgba(232, 119, 58, 0.15)',
  unit = '%',
  height = 240,
  referenceThreshold,
}) {
  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white border border-stone-200 p-2.5 rounded-xl shadow-elevated text-xs font-mono">
          <p className="text-stone-400 mb-1">Time: {label}</p>
          <p className="font-semibold text-stone-800 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: strokeColor }} />
            <span>{payload[0].value}{unit}</span>
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-card">
      <div className="flex items-center justify-between mb-4">
        <h4 className="text-xs font-semibold text-stone-800 tracking-tight">{title}</h4>
        {referenceThreshold && (
          <span className="text-[10px] font-mono text-stone-500">
            Threshold: {referenceThreshold}{unit}
          </span>
        )}
      </div>

      <div style={{ width: '100%', height }}>
        <ResponsiveContainer>
          <AreaChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id={`grad-${dataKey}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={strokeColor} stopOpacity={0.28} />
                <stop offset="95%" stopColor={strokeColor} stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#E7E5E4" vertical={false} />
            <XAxis
              dataKey="time"
              stroke="#A8A29E"
              fontSize={10}
              tickLine={false}
              axisLine={{ stroke: '#E7E5E4' }}
            />
            <YAxis
              stroke="#A8A29E"
              fontSize={10}
              tickLine={false}
              axisLine={{ stroke: '#E7E5E4' }}
              tickFormatter={(v) => `${v}${unit === '%' ? '%' : ''}`}
            />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey={dataKey}
              stroke={strokeColor}
              strokeWidth={2}
              fillOpacity={1}
              fill={`url(#grad-${dataKey})`}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
