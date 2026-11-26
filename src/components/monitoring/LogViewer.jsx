import React, { useState } from 'react';
import { Terminal, Copy, Check, Search } from 'lucide-react';
import { useToast } from '../../context/ToastContext';

export function LogViewer({ logs = [], maxHeight = 'max-h-96' }) {
  const [filterLevel, setFilterLevel] = useState('ALL');
  const [search, setSearch] = useState('');
  const [copied, setCopied] = useState(false);
  const { addToast } = useToast();

  const filteredLogs = logs.filter((log) => {
    const matchesLevel = filterLevel === 'ALL' || log.level === filterLevel;
    const matchesSearch =
      !search ||
      log.message.toLowerCase().includes(search.toLowerCase()) ||
      log.service.toLowerCase().includes(search.toLowerCase());
    return matchesLevel && matchesSearch;
  });

  const handleCopy = () => {
    const text = filteredLogs
      .map((l) => `[${l.timestamp}] [${l.level}] [${l.service}] ${l.message}`)
      .join('\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    addToast('Logs Copied', 'All filtered log lines copied to clipboard', 'info', 2500);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden font-mono text-xs flex flex-col shadow-card">
      {/* Terminal Header */}
      <div className="bg-stone-50 px-4 py-2.5 border-b border-stone-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-stone-700">
          <Terminal className="w-4 h-4 text-brand-teal" />
          <span className="font-semibold text-xs tracking-wider uppercase">Isolated Sandbox Container Logs</span>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse ml-1" />
        </div>

        {/* Filters and search */}
        <div className="flex items-center gap-2">
          {/* Level Filter */}
          <div className="flex items-center bg-white rounded-lg border border-stone-200 p-0.5 text-[11px]">
            {['ALL', 'ERROR', 'WARN', 'INFO'].map((level) => (
              <button
                key={level}
                onClick={() => setFilterLevel(level)}
                className={`px-2 py-0.5 rounded-md transition-colors ${
                  filterLevel === level
                    ? 'bg-stone-800 text-white font-semibold'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                {level}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              placeholder="Search logs..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-6 pr-2 py-1 bg-white rounded-lg border border-stone-200 text-[11px] text-stone-700 focus:outline-none focus:border-brand-primary w-32 sm:w-44"
            />
          </div>

          {/* Copy Button */}
          <button
            onClick={handleCopy}
            className="p-1.5 rounded-lg bg-white hover:bg-stone-100 border border-stone-200 text-stone-500 hover:text-stone-800 transition-colors"
            title="Copy logs"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Log lines container */}
      <div className={`p-4 overflow-y-auto space-y-1.5 ${maxHeight} text-[11px] leading-relaxed bg-stone-50/40 selection:bg-orange-100`}>
        {filteredLogs.length === 0 ? (
          <div className="text-center py-8 text-stone-400 italic">
            No log entries match the current filter criteria.
          </div>
        ) : (
          filteredLogs.map((log) => {
            let levelBadge = 'text-stone-500';
            if (log.level === 'ERROR') levelBadge = 'text-rose-700 bg-rose-100 border border-rose-200 px-1.5 rounded font-bold';
            else if (log.level === 'WARN') levelBadge = 'text-amber-700 bg-amber-100 border border-amber-200 px-1.5 rounded font-bold';
            else if (log.level === 'INFO') levelBadge = 'text-teal-700 bg-teal-50 border border-teal-200 px-1.5 rounded';

            return (
              <div key={log.id} className="flex items-start gap-2 hover:bg-stone-100/80 p-1 rounded-lg transition-colors group">
                <span className="text-stone-400 select-none shrink-0 font-mono text-[10px] pt-0.5">[{log.timestamp}]</span>
                <span className={`shrink-0 text-[10px] ${levelBadge}`}>{log.level}</span>
                <span className="text-stone-600 font-semibold shrink-0 group-hover:text-stone-900">
                  {log.service}:
                </span>
                <span className={`${log.level === 'ERROR' ? 'text-rose-700' : log.level === 'WARN' ? 'text-amber-700' : 'text-stone-700'} break-all`}>
                  {log.message}
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
