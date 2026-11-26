import React, { useState } from 'react';
import { Copy, Check, Download, FileCode, ShieldAlert } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { Button } from '../ui/Button';

export function CodeDiffViewer({
  targetFile = 'services/order/payment_client.py',
  beforeCode = '',
  afterCode = '',
  language = 'python',
  patchTitle = 'Resilience Code Patch',
  unifiedPatch = '',
}) {
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState('split');
  const { addToast } = useToast();

  const handleCopy = () => {
    navigator.clipboard.writeText(afterCode);
    setCopied(true);
    addToast('Patch Copied', 'Suggested patch copied to clipboard for IDE review', 'info');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const patchContent = unifiedPatch || `--- a/${targetFile}\n+++ b/${targetFile}\n@@ -1,10 +1,28 @@\n${afterCode}`;
    const blob = new Blob([patchContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `faultlens-remediation-${Date.now()}.patch`;
    link.click();
    URL.revokeObjectURL(url);
    addToast('Patch Downloaded', 'Git patch file downloaded for local review', 'success');
  };

  return (
    <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-card flex flex-col font-mono text-xs">
      {/* Top File Bar */}
      <div className="bg-stone-50 px-4 py-3 border-b border-stone-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-stone-700">
          <FileCode className="w-4 h-4 text-brand-primary" />
          <span className="font-semibold text-xs text-stone-800">{targetFile}</span>
          <span className="text-[10px] text-stone-500 bg-white px-2 py-0.5 rounded-md border border-stone-200">
            {language}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* View mode toggle */}
          <div className="flex items-center bg-white rounded-lg border border-stone-200 p-0.5 text-[11px]">
            <button
              onClick={() => setViewMode('split')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                viewMode === 'split' ? 'bg-stone-800 text-white font-medium' : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              Side-by-Side
            </button>
            <button
              onClick={() => setViewMode('unified')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                viewMode === 'unified' ? 'bg-stone-800 text-white font-medium' : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              Unified Diff
            </button>
          </div>

          <Button variant="secondary" size="sm" icon={copied ? Check : Copy} onClick={handleCopy}>
            {copied ? 'Copied' : 'Copy Patch'}
          </Button>

          <Button variant="secondary" size="sm" icon={Download} onClick={handleDownload}>
            Download .patch
          </Button>
        </div>
      </div>

      {/* Code Display Area */}
      {viewMode === 'split' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-stone-200 text-[11px] leading-relaxed">
          {/* Before Column */}
          <div className="p-4 bg-rose-50/50">
            <div className="flex items-center justify-between pb-2 mb-3 border-b border-rose-200/70 text-rose-700 font-semibold text-[10px] uppercase tracking-wider">
              <span>Original (Unprotected Synchronous Call)</span>
              <span className="text-rose-600 font-bold">- Original</span>
            </div>
            <pre className="text-rose-900 whitespace-pre-wrap font-mono overflow-x-auto">
              {beforeCode}
            </pre>
          </div>

          {/* After Column */}
          <div className="p-4 bg-emerald-50/50">
            <div className="flex items-center justify-between pb-2 mb-3 border-b border-emerald-200/70 text-emerald-700 font-semibold text-[10px] uppercase tracking-wider">
              <span>Suggested Patch ({patchTitle})</span>
              <span className="text-emerald-600 font-bold">+ Proposed Patch</span>
            </div>
            <pre className="text-emerald-900 whitespace-pre-wrap font-mono overflow-x-auto">
              {afterCode}
            </pre>
          </div>
        </div>
      ) : (
        <div className="p-4 bg-stone-50/50 text-[11px] leading-relaxed overflow-x-auto">
          <div className="text-stone-500 pb-2 mb-2 border-b border-stone-200">
            @@ -1,10 +1,28 @@ Suggested Patch for Developer Review
          </div>
          <div className="space-y-0.5 font-mono">
            {beforeCode.split('\n').map((line, i) => (
              <div key={`rem-${i}`} className="bg-rose-50 text-rose-800 px-2 py-0.5 rounded">
                - {line}
              </div>
            ))}
            {afterCode.split('\n').map((line, i) => (
              <div key={`add-${i}`} className="bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded">
                + {line}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Safety Notice Footer */}
      <div className="bg-stone-50 px-4 py-2.5 border-t border-stone-200 flex items-center justify-between text-[11px] text-stone-500">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" />
          <span>Non-autonomous safeguard: FaultLens will never push code to VCS or deploy to production without manual engineer review.</span>
        </div>
      </div>
    </div>
  );
}
