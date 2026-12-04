import React, { useState, useEffect } from 'react';
import { Link, useSearchParams, useParams, useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/layout/PageHeader';
import { EvidenceList } from '../components/analysis/EvidenceList';
import { IncidentTimeline } from '../components/analysis/IncidentTimeline';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { LoadingSpinner } from '../components/ui/Loading';
import { ErrorState } from '../components/ui/ErrorState';
import { EmptyState } from '../components/ui/EmptyState';
import { analysisService } from '../services/analysisService';
import { experimentService } from '../services/experimentService';
import {
  Sparkles,
  CheckCircle2,
  ArrowRight,
  Radio,
  SlidersHorizontal
} from 'lucide-react';

export function RootCausePage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [experiments, setExperiments] = useState([]);
  const [selectedExpId, setSelectedExpId] = useState('');

  const [searchParams, setSearchParams] = useSearchParams();
  const params = useParams();
  const navigate = useNavigate();

  const queryExpId = params.experimentId || searchParams.get('experimentId');

  useEffect(() => {
    let isMounted = true;
    async function loadExperiments() {
      try {
        const list = await experimentService.getExperiments();
        if (isMounted && Array.isArray(list)) {
          setExperiments(list);
          if (!queryExpId && list.length > 0) {
            setSelectedExpId(list[0].id);
          }
        }
      } catch (err) {
        console.warn('Could not load experiments list for selector', err);
      }
    }
    loadExperiments();
    return () => {
      isMounted = false;
    };
  }, [queryExpId]);

  useEffect(() => {
    if (queryExpId) {
      setSelectedExpId(queryExpId);
    }
  }, [queryExpId]);

  const loadRCA = async () => {
    setLoading(true);
    setError(null);
    try {
      const targetId = selectedExpId || queryExpId || null;
      const res = await analysisService.getRootCauseAnalysis(targetId);
      setData(res);
      if (res?.experimentId && res.experimentId !== selectedExpId) {
        setSelectedExpId(res.experimentId);
      }
    } catch (e) {
      console.error('Failed to load RCA', e);
      setError(e.message || 'Failed to generate Root Cause Analysis from backend engine');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRCA();
  }, [selectedExpId]);

  const handleExperimentChange = (newExpId) => {
    setSelectedExpId(newExpId);
    setSearchParams(newExpId ? { experimentId: newExpId } : {});
  };

  if (loading) {
    return (
      <div className="py-24">
        <LoadingSpinner message="Tracing the selected experiment through the application graph..." size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-4xl mx-auto py-12">
        <ErrorState
          title="Root Cause Analysis Failed"
          message={error}
          onRetry={loadRCA}
        />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-4xl mx-auto py-12">
        <EmptyState
          title="No RCA Data Available"
          message="No experiment record found to evaluate root cause. Run a chaos experiment first."
          actionLabel="Create Chaos Test"
          onAction={() => navigate('/experiments/new')}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <PageHeader
        title="Root Cause Analysis"
        subtitle="Trace the selected experiment's injected fault through the application's dependency graph."
        breadcrumbs={[
          { label: 'Platform', to: '/dashboard' },
          { label: 'Analysis' },
          { label: 'Root Cause' }
        ]}
        badge={
          <div className="flex items-center gap-2">
            {data?.aiEnhanced && (
              <Badge variant="ai" size="sm">Gemini Enhanced</Badge>
            )}
            <Badge variant="info" size="sm">Experiment graph trace</Badge>
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {experiments.length > 0 && (
              <div className="flex items-center gap-1.5 bg-white border border-stone-200 rounded-xl px-2.5 py-1.5 text-xs font-mono shadow-sm">
                <SlidersHorizontal className="w-3.5 h-3.5 text-stone-400" />
                <span className="text-stone-400 text-[11px] hidden sm:inline">Experiment:</span>
                <select
                  value={selectedExpId || data?.experimentId}
                  onChange={(e) => handleExperimentChange(e.target.value)}
                  className="bg-transparent text-stone-700 text-xs focus:outline-none cursor-pointer max-w-[180px] truncate"
                >
                  {experiments.map((exp) => (
                    <option key={exp.id} value={exp.id} className="bg-white text-stone-700">
                      {exp.targetServiceName || exp.name} ({exp.faultType})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <Link to={selectedExpId || data?.experimentId ? `/remediation?experimentId=${selectedExpId || data?.experimentId}` : '/remediation'}>
              <Button variant="primary" size="sm" icon={Sparkles}>
                AI Remediation
              </Button>
            </Link>
          </div>
        }
      />

      {/* MAIN RESULT CARD: EXPERIMENT FAULT SOURCE */}
      <div className="bg-white border-2 border-rose-300 rounded-3xl p-6 shadow-elevated relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-200">
          <div>
            <div className="flex items-center gap-2 text-rose-600 font-mono text-xs uppercase tracking-wider font-semibold">
              <Radio className="w-4 h-4 animate-pulse" />
              <span>INJECTED FAULT SOURCE</span>
            </div>
            <h2 className="text-2xl font-extrabold text-stone-900 mt-1">
              {data?.targetServiceName || data?.targetService}
            </h2>
            <p className="text-xs text-stone-500 mt-0.5 font-mono">
              Target Service: <span className="text-rose-600 font-semibold">{data?.targetServiceName || data?.targetService}</span>
              {data?.rootCauseService?.containerId && (
                <span> • Container: <span className="text-stone-700">{data?.rootCauseService?.containerId}</span></span>
              )}
              <span> • Severity: <span className="text-rose-600 font-semibold">{data?.severity}</span></span>
              <span> • Fault: <span className="text-amber-600 font-semibold">{data?.faultType}</span></span>
            </p>
          </div>
        </div>

        <p className="text-sm text-stone-700 mt-4 leading-relaxed">
          {data?.summary}
        </p>
      </div>

      {/* WHY THIS SERVICE IS SHOWN AS THE FAULT SOURCE */}
      <Card>
        <CardHeader>
          <CardTitle>How this trace was produced</CardTitle>
          <CardDescription>
            This explanation uses the selected experiment and the application's dependency graph.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-xs sm:text-sm text-stone-700 leading-relaxed font-mono bg-stone-50 p-4 rounded-xl border border-stone-200">
            {data?.whyExplanation}
          </p>

        </CardContent>
      </Card>

      {/* GEMINI AI ANALYSIS (only present when the backend key is configured) */}
      {data?.aiEnhanced && data?.aiAnalysis && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-brand-primary" />
                  AI Incident Narrative
                </CardTitle>
                <CardDescription>
                  Generated by {data.aiAnalysis.model || 'Google Gemini'} from the experiment record and dependency graph evidence
                </CardDescription>
              </div>
              <Badge variant="ai" size="sm">Gemini Enhanced</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.aiAnalysis.summary && (
              <div className="space-y-1.5">
                <span className="text-[10px] font-mono uppercase text-stone-400 font-semibold">Incident Summary</span>
                <p className="text-xs sm:text-sm text-stone-700 leading-relaxed bg-gradient-to-br from-orange-50 to-amber-50 p-4 rounded-xl border border-orange-200">
                  {data.aiAnalysis.summary}
                </p>
              </div>
            )}

            {data.aiAnalysis.whyAnalysis && (
              <div className="space-y-1.5">
                <span className="text-[10px] font-mono uppercase text-stone-400 font-semibold">Why This Is The Root Cause</span>
                <p className="text-xs text-stone-700 leading-relaxed bg-stone-50 p-4 rounded-xl border border-stone-200">
                  {data.aiAnalysis.whyAnalysis}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.aiAnalysis.riskAssessment && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200">
                  <span className="text-[10px] font-mono uppercase text-rose-500 font-semibold block mb-1">Residual Risk</span>
                  <p className="text-xs text-rose-900 leading-relaxed">{data.aiAnalysis.riskAssessment}</p>
                </div>
              )}
              {data.aiAnalysis.confidenceNote && (
                <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200">
                  <span className="text-[10px] font-mono uppercase text-brand-teal font-semibold block mb-1">Confidence Interpretation</span>
                  <p className="text-xs text-stone-700 leading-relaxed">{data.aiAnalysis.confidenceNote}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* SERVICES CONNECTED TO THE SELECTED TARGET */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Dependent services ({data?.downstreamSymptoms?.length || 0})</CardTitle>
                  <CardDescription>Services that depend on the selected fault target</CardDescription>
                </div>
                <Badge variant="warning" size="sm">
                  In dependency path
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              {data?.downstreamSymptoms?.length === 0 ? (
                <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-500 font-mono text-center">
                  No downstream caller services were affected. Blast radius is strictly isolated to the target service.
                </div>
              ) : (
                <div className="space-y-3">
                  {data?.downstreamSymptoms?.map((symp, idx) => (
                    <div
                      key={symp.id || idx}
                      className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 flex flex-col gap-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                          <span className="text-xs font-bold text-stone-800">{symp.name}</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-md bg-amber-50 border border-amber-200 text-amber-700 uppercase">
                            Tier {symp.level} • {symp.role}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-rose-600 font-semibold uppercase">
                          Symptom
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-600 font-mono leading-relaxed">
                        {symp.symptom}
                      </p>
                      <p className="text-[10px] text-stone-400 font-mono">
                        {symp.whySymptom}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Other services ({data?.unaffectedServices?.length || 0})</CardTitle>
                  <CardDescription>Services outside the traced dependency path</CardDescription>
                </div>
                <Badge variant="info" size="sm">
                  Outside path
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              {data?.unaffectedServices?.length === 0 ? (
                <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-500 font-mono text-center">
                  All services in this application are connected to the selected fault through the dependency graph.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
                  {data?.unaffectedServices?.map((u, idx) => (
                    <div
                      key={u.id || idx}
                      className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between text-xs font-mono"
                    >
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                        <span className="text-stone-700 font-medium">{u.name}</span>
                      </div>
                      <span className="text-[10px] text-stone-500 font-semibold">{u.status}</span>
                    </div>
                  ))}
                </div>
              )}
              <p className="text-[10px] text-stone-400 font-mono mt-3 leading-relaxed">
                These services are not on the dependency path identified for this experiment.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* EXPERIMENT EVIDENCE AND TIMELINE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Experiment and graph details ({data?.evidence?.length || 0})</CardTitle>
              <CardDescription>Details from the experiment record and application graph</CardDescription>
            </CardHeader>
            <CardContent>
              <EvidenceList evidence={data?.evidence} />
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-6 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Experiment timeline</CardTitle>
              <CardDescription>Events associated with this experiment</CardDescription>
            </CardHeader>
            <CardContent>
              <IncidentTimeline timeline={data?.timeline} />
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ACTIONABLE RESILIENCE RECOMMENDATIONS */}
      {data?.recommendations && data.recommendations.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Actionable Resilience Recommendations</CardTitle>
                <CardDescription>Rule-based suggestions for improving resilience</CardDescription>
              </div>
              <Badge variant="info" size="sm">
                Suggestions
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {data.recommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="p-4 rounded-2xl bg-stone-50 border border-stone-200 flex flex-col justify-between hover:border-stone-300 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-white border border-stone-200 text-brand-teal uppercase font-semibold">
                        {rec.category}
                      </span>
                      <span className={`text-[10px] font-mono font-bold ${
                        rec.priority === 'Critical' ? 'text-rose-600' : 'text-amber-600'
                      }`}>
                        {rec.priority}
                      </span>
                    </div>
                    <h5 className="text-xs font-bold text-stone-900 mb-1">{rec.title}</h5>
                    <p className="text-[11px] text-stone-500 font-mono leading-relaxed">
                      {rec.description}
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-stone-200/70 flex items-center justify-between text-[10px] font-mono text-stone-400">
                    <span>Target: {rec.targetService}</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Next Step Action */}
      <div className="p-5 rounded-2xl bg-white border border-stone-200 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h4 className="text-sm font-semibold text-stone-900">Ready for Remediation?</h4>
          <p className="text-xs text-stone-500 mt-0.5 font-mono">
            Review proposed resilience patches for {data?.targetServiceName || data?.targetService} and dependent callers.
          </p>
        </div>
        <Link to="/remediation">
          <Button variant="primary" size="md" icon={ArrowRight}>
            View AI Remediation & Suggested Patch
          </Button>
        </Link>
      </div>
    </div>
  );
}
