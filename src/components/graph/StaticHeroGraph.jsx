import React from 'react';
import { Network, Server, Database, Radio, AlertTriangle, XCircle, CheckCircle2 } from 'lucide-react';

export function StaticHeroGraph() {
  return (
    <div className="relative w-full max-w-lg mx-auto bg-white/95 border border-stone-200 rounded-3xl p-6 shadow-elevated backdrop-blur-md overflow-hidden">
      {/* Background Grid */}
      <div className="absolute inset-0 engineering-grid-subtle opacity-60 pointer-events-none" />

      {/* Top Header Badge */}
      <div className="relative flex items-center justify-between pb-4 mb-4 border-b border-stone-200 text-[11px] font-mono">
        <div className="flex items-center gap-2 text-stone-700">
          <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
          <span className="font-semibold text-stone-800">LIVE RESILIENCE TOPOLOGY</span>
        </div>
        <span className="text-stone-500 bg-stone-50 px-2.5 py-0.5 rounded-full border border-stone-200">
          Propagation Blast Radius
        </span>
      </div>

      {/* Diagram container */}
      <div className="relative flex flex-col items-center space-y-5 py-2">
        {/* Level 1: API Gateway */}
        <div className="relative z-10 w-56 p-3 rounded-2xl bg-orange-50/70 border border-orange-200 shadow-card">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-orange-100 border border-orange-200 flex items-center justify-center text-brand-primary">
                <Network className="w-3.5 h-3.5" />
              </div>
              <span className="text-xs font-semibold text-stone-800">API Gateway</span>
            </div>
            <span className="flex items-center gap-1 text-[10px] font-mono text-orange-600 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-primary" />
              DEGRADED
            </span>
          </div>
          <div className="mt-2 text-[10px] font-mono text-stone-500 flex justify-between pt-1.5 border-t border-orange-200/60">
            <span>Latency: 420ms</span>
            <span className="text-orange-600 font-semibold">Errors: 12.4%</span>
          </div>
        </div>

        {/* Level 2: Auth and Order Services */}
        <div className="w-full flex items-center justify-between px-2 sm:px-6 relative z-10">
          {/* Auth Service (Healthy) */}
          <div className="w-40 sm:w-44 p-2.5 rounded-2xl bg-white border border-stone-200 shadow-card">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 min-w-0">
                <div className="w-5 h-5 rounded-md bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                  <Server className="w-3 h-3" />
                </div>
                <span className="text-xs font-semibold text-stone-800 truncate">Auth Service</span>
              </div>
              <span className="flex items-center gap-1 text-[9px] font-mono text-emerald-600">
                <CheckCircle2 className="w-2.5 h-2.5" />
                OK
              </span>
            </div>
            <div className="mt-1.5 text-[9px] font-mono text-stone-400 flex justify-between">
              <span>19ms</span>
              <span className="text-emerald-600 font-medium">0.0% err</span>
            </div>
          </div>

          {/* Order Service (Degraded) */}
          <div className="w-40 sm:w-44 p-2.5 rounded-2xl bg-orange-50/70 border border-orange-200 shadow-card">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 min-w-0">
                <div className="w-5 h-5 rounded-md bg-orange-100 border border-orange-200 flex items-center justify-center text-brand-primary">
                  <Server className="w-3 h-3" />
                </div>
                <span className="text-xs font-semibold text-stone-800 truncate">Order Service</span>
              </div>
              <span className="flex items-center gap-1 text-[9px] font-mono text-orange-600">
                <AlertTriangle className="w-2.5 h-2.5" />
                DEGRADED
              </span>
            </div>
            <div className="mt-1.5 text-[9px] font-mono text-stone-500 flex justify-between">
              <span className="text-orange-600 font-medium">1,480ms</span>
              <span className="text-orange-600 font-medium">18.6% err</span>
            </div>
          </div>
        </div>

        {/* Level 3: Payment and Inventory */}
        <div className="w-full flex items-center justify-between px-2 sm:px-6 relative z-10">
          {/* Payment Service (FAILED - Injected Fault) */}
          <div className="w-40 sm:w-44 p-2.5 rounded-2xl bg-rose-50 border-2 border-rose-400 shadow-md ring-2 ring-rose-400/20">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 min-w-0">
                <div className="w-5 h-5 rounded-md bg-rose-100 border border-rose-200 flex items-center justify-center text-rose-600">
                  <Server className="w-3 h-3" />
                </div>
                <span className="text-xs font-bold text-rose-900 truncate">Payment Svc</span>
              </div>
              <span className="flex items-center gap-1 text-[9px] font-mono font-bold text-rose-700 bg-rose-100 px-1.5 py-0.5 rounded-md">
                <XCircle className="w-2.5 h-2.5 text-rose-500" />
                FAILED
              </span>
            </div>
            <div className="mt-1.5 text-[9px] font-mono text-rose-700 flex justify-between">
              <span>3,200ms</span>
              <span className="font-bold">34.8% err</span>
            </div>
          </div>

          {/* Inventory Service (Healthy) */}
          <div className="w-40 sm:w-44 p-2.5 rounded-2xl bg-white border border-stone-200 shadow-card">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 min-w-0">
                <div className="w-5 h-5 rounded-md bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                  <Server className="w-3 h-3" />
                </div>
                <span className="text-xs font-semibold text-stone-800 truncate">Inventory</span>
              </div>
              <span className="flex items-center gap-1 text-[9px] font-mono text-emerald-600">
                <CheckCircle2 className="w-2.5 h-2.5" />
                OK
              </span>
            </div>
            <div className="mt-1.5 text-[9px] font-mono text-stone-400 flex justify-between">
              <span>26ms</span>
              <span className="text-emerald-600 font-medium">0.0% err</span>
            </div>
          </div>
        </div>

        {/* Level 4: Database */}
        <div className="relative z-10 w-52 p-2.5 rounded-2xl bg-white border border-stone-200 shadow-card">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 rounded-md bg-teal-50 border border-teal-200 flex items-center justify-center text-brand-teal">
                <Database className="w-3 h-3" />
              </div>
              <span className="text-xs font-semibold text-stone-800">PostgreSQL Primary</span>
            </div>
            <span className="flex items-center gap-1 text-[9px] font-mono text-emerald-600">
              <CheckCircle2 className="w-2.5 h-2.5" />
              HEALTHY
            </span>
          </div>
          <div className="mt-1.5 text-[9px] font-mono text-stone-400 flex justify-between">
            <span>7ms response</span>
            <span>Pool 38%</span>
          </div>
        </div>

        {/* Failure propagation callout overlay */}
        <div className="w-full mt-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between text-[11px] font-mono text-rose-700">
          <div className="flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-rose-500 animate-pulse" />
            <span>Root Fault: Payment Process Crash</span>
          </div>
          <span className="text-rose-500 text-[10px]">Cascade: 2 hops</span>
        </div>
      </div>
    </div>
  );
}
