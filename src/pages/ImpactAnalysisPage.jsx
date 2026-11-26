import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../components/layout/PageHeader';
import { ImpactPropagationFlow } from '../components/analysis/ImpactPropagationFlow';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { LoadingSpinner } from '../components/ui/Loading';
import { analysisService } from '../services/analysisService';
import {
  HelpCircle,
  Sparkles
} from 'lucide-react';

export function ImpactAnalysisPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    async function loadImpact() {
      setLoading(true);
      try {
        const res = await analysisService.getImpactAnalysis('exp-101');
        if (isMounted) setData(res);
      } catch (e) {
        console.error('Failed to load impact analysis', e);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadImpact();
    return () => {
      isMounted = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="py-24">
        <LoadingSpinner message="Calculating failure propagation blast radius and cascade graph..." size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <PageHeader
        title="Experiment Impact Analysis"
        subtitle="Blast radius assessment: Track how injected faults cascade across inter-service dependencies to end-user traffic."
        breadcrumbs={[
          { label: 'Platform', to: '/dashboard' },
          { label: 'Analysis' },
          { label: 'Impact' }
        ]}
        badge={
          <Badge variant="critical" size="sm">
            Impact Detected (2 Cascades)
          </Badge>
        }
        actions={
          <div className="flex items-center gap-2">
            <Link to="/analysis/root-cause">
              <Button variant="secondary" size="sm" icon={HelpCircle}>
                Root Cause Analysis
              </Button>
            </Link>
            <Link to="/remediation">
              <Button variant="primary" size="sm" icon={Sparkles}>
                AI Remediation
              </Button>
            </Link>
          </div>
        }
      />

      {/* SUMMARY BANNER */}
      <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-card">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono">
          <div>
            <span className="text-stone-400 uppercase text-[10px] block">Fault Injected</span>
            <span className="font-bold text-stone-900 text-sm">{data?.faultInjected.serviceName}</span>
          </div>
          <div>
            <span className="text-stone-400 uppercase text-[10px] block">Fault Type</span>
            <span className="text-rose-600 font-semibold">{data?.faultInjected.faultType}</span>
          </div>
          <div>
            <span className="text-stone-400 uppercase text-[10px] block">Severity</span>
            <span className="text-amber-600 font-semibold">{data?.faultInjected.severity}</span>
          </div>
          <div>
            <span className="text-stone-400 uppercase text-[10px] block">Experiment Result</span>
            <span className="text-rose-600 font-bold">{data?.result}</span>
          </div>
        </div>
      </div>

      {/* MAIN TWO-COLUMN SECTION */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-stone-200 rounded-2xl p-5 shadow-card">
          <div className="border-b border-stone-100 pb-3 mb-4">
            <h3 className="text-sm font-semibold text-stone-900">Failure Propagation Flow</h3>
            <p className="text-xs text-stone-500">Directional blast radius from origin fault to user impact</p>
          </div>

          <ImpactPropagationFlow propagationPath={data?.propagationPath} />
        </div>

        <div className="lg:col-span-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Affected Services Breakdown</CardTitle>
              <CardDescription>Severity tier assignment based on error rates and latency deviation</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {data?.affectedServices.map((svc) => {
                let badgeVariant = 'healthy';
                if (svc.tier === 'Critical') badgeVariant = 'critical';
                else if (svc.tier === 'Degraded') badgeVariant = 'degraded';
                else if (svc.tier === 'Warning') badgeVariant = 'degraded';

                return (
                  <div
                    key={svc.name}
                    className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-stone-900">{svc.name}</span>
                      <Badge variant={badgeVariant} size="sm">
                        {svc.tier.toUpperCase()}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-stone-500 font-mono leading-relaxed">
                      {svc.detail}
                    </p>
                    <div className="flex items-center gap-4 text-[10px] font-mono text-stone-400 pt-1 border-t border-stone-200/70">
                      <span>Error Rate: <strong className="text-stone-700">{svc.errorRate}</strong></span>
                      <span>Latency: <strong className="text-stone-700">{svc.latency}</strong></span>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Telemetry: Before vs After Experiment</CardTitle>
              <CardDescription>Quantified delta across SLA metrics</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead>
                    <tr className="border-b border-stone-200 text-stone-400 text-[11px]">
                      <th className="pb-2 font-medium">Metric</th>
                      <th className="pb-2 font-medium">Baseline (Pre-fault)</th>
                      <th className="pb-2 font-medium">Experiment Window</th>
                      <th className="pb-2 font-medium text-right">Delta</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    <tr>
                      <td className="py-2.5 font-sans text-stone-700">Error Rate</td>
                      <td className="py-2.5 text-emerald-600">{data?.metricsComparison.errorRate.before}</td>
                      <td className="py-2.5 text-rose-600 font-bold">{data?.metricsComparison.errorRate.during}</td>
                      <td className="py-2.5 text-right text-rose-600 font-bold">{data?.metricsComparison.errorRate.delta}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 font-sans text-stone-700">P99 Latency</td>
                      <td className="py-2.5 text-stone-600">{data?.metricsComparison.responseTime.before}</td>
                      <td className="py-2.5 text-amber-600 font-bold">{data?.metricsComparison.responseTime.during}</td>
                      <td className="py-2.5 text-right text-amber-600 font-bold">{data?.metricsComparison.responseTime.delta}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 font-sans text-stone-700">Failed Checkouts</td>
                      <td className="py-2.5 text-stone-500">{data?.metricsComparison.requestFailures.before}</td>
                      <td className="py-2.5 text-rose-600 font-bold">{data?.metricsComparison.requestFailures.during}</td>
                      <td className="py-2.5 text-right text-rose-600 font-bold">{data?.metricsComparison.requestFailures.delta}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 font-sans text-stone-700">Throughput</td>
                      <td className="py-2.5 text-stone-600">{data?.metricsComparison.throughput.before}</td>
                      <td className="py-2.5 text-stone-600">{data?.metricsComparison.throughput.during}</td>
                      <td className="py-2.5 text-right text-amber-600 font-bold">{data?.metricsComparison.throughput.delta}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
