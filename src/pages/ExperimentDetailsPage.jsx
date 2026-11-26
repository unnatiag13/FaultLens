import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { PageHeader } from '../components/layout/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { LoadingSpinner } from '../components/ui/Loading';
import { DependencyGraph } from '../components/graph/DependencyGraph';
import { useToast } from '../context/ToastContext';
import { experimentService } from '../services/experimentService';
import { applicationService } from '../services/applicationService';
import {
  Radio,
  StopCircle,
  Zap,
  HelpCircle,
  Sparkles,
  CheckCircle2,
  GitFork
} from 'lucide-react';

export function ExperimentDetailsPage() {
  const { id } = useParams();
  const { addToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [experiment, setExperiment] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(60);
  const [isRunning, setIsRunning] = useState(false);
  const [graphData, setGraphData] = useState({ nodes: [], edges: [] });
  const [services, setServices] = useState([]);

  useEffect(() => {
    let isMounted = true;
    async function loadExp() {
      setLoading(true);
      try {
        const [exp, tl] = await Promise.all([
          experimentService.getExperimentById(id),
          experimentService.getTimeline(id),
        ]);
        if (isMounted) {
          setExperiment(exp);
          setTimeline(tl);
          setDuration(exp.duration || 60);
          const running = exp.status === 'Running';
          setIsRunning(running);
          setElapsed(exp.elapsed || 0);

          if (exp.applicationId) {
            try {
              const [deps, srvs] = await Promise.all([
                applicationService.getDependencies(exp.applicationId),
                applicationService.getServices(exp.applicationId),
              ]);
              if (isMounted) {
                setGraphData(deps || { nodes: [], edges: [] });
                setServices(srvs || []);
              }
            } catch (err) {
              console.error('Failed to load application topology for experiment', err);
            }
          }
        }
      } catch (e) {
        console.error('Failed to load experiment details', e);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadExp();
    return () => {
      isMounted = false;
    };
  }, [id]);

  const handleStop = async () => {
    try {
      const updated = await experimentService.stopExperiment(id);
      setExperiment(updated);
      setIsRunning(false);
      addToast(
        'Experiment Stopped',
        updated.result || 'Experiment stopped and target service recovered.',
        'warning'
      );
    } catch (e) {
      addToast('Error', e.message, 'error');
    }
  };

  useEffect(() => {
    if (!isRunning || elapsed >= duration) return;

    const interval = setInterval(() => {
      setElapsed((prev) => Math.min(prev + 1, duration));
    }, 1000);

    return () => clearInterval(interval);
  }, [isRunning, elapsed, duration]);

  useEffect(() => {
    if (!isRunning || elapsed < duration) return;

    let cancelled = false;

    async function completeExperiment() {
      try {
        const updated = await experimentService.completeExperiment(id);

        if (!cancelled) {
          setExperiment(updated);
          setIsRunning(false);
          addToast(
            'Experiment Recovered',
            updated.result || 'Experiment window ended and service recovered.',
            'info'
          );
        }
      } catch (e) {
        if (!cancelled) {
          addToast('Status Update Failed', e.message, 'error');
        }
      }
    }

    completeExperiment();

    return () => {
      cancelled = true;
    };
  }, [isRunning, elapsed, duration, id, addToast]);

  const formatSeconds = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const remaining = Math.max(0, duration - elapsed);

  if (loading) {
    return (
      <div className="py-24">
        <LoadingSpinner message="Reading telemetry stream from isolated runner..." size="lg" />
      </div>
    );
  }

  const isRecovered =
    experiment?.status === 'Recovered' ||
    experiment?.status === 'Completed';

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <PageHeader
        title={experiment?.name || 'Controlled Resilience Test'}
        subtitle={`Target service: ${experiment?.targetServiceName} (${experiment?.faultType}) in isolated sandbox environment.`}
        breadcrumbs={[
          { label: 'Experiments', to: '/experiments' },
          { label: experiment?.name || 'Experiment Details' }
        ]}
        badge={
          <Badge
            variant={
              isRunning
                ? 'running'
                : isRecovered
                ? 'healthy'
                : experiment?.status === 'Failed'
                ? 'critical'
                : 'completed'
            }
            size="sm"
          >
            {isRunning
              ? (experiment?.dockerFaultExecuted
                ? '● RUNNING - FAULT INJECTED'
                : '● RUNNING')
              : isRecovered
              ? 'RECOVERED'
              : (experiment?.result === 'Stopped by Operator'
                ? 'STOPPED'
                : (experiment?.status || 'COMPLETED').toUpperCase())}
          </Badge>
        }
        actions={
          isRunning ? (
            <Button variant="danger" size="sm" icon={StopCircle} onClick={handleStop}>
              Stop Experiment
            </Button>
          ) : (
            <div className="flex items-center gap-2">
              <Link to={experiment?.id ? `/analysis/impact?experimentId=${experiment.id}` : '/analysis/impact'}>
                <Button variant="secondary" size="sm" icon={Zap}>
                  Impact Analysis
                </Button>
              </Link>
              <Link to={experiment?.id ? `/analysis/root-cause?experimentId=${experiment.id}` : '/analysis/root-cause'}>
                <Button variant="primary" size="sm" icon={HelpCircle}>
                  Root Cause Analysis
                </Button>
              </Link>
            </div>
          )
        }
      />

      {/* COUNTDOWN & TELEMETRY PROGRESS PANEL */}
      <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-card relative overflow-hidden">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-center divide-y sm:divide-y-0 sm:divide-x divide-stone-200">
          <div className="space-y-1">
            <span className="text-[10px] uppercase font-mono text-stone-400">Target Microservice</span>
            <p className="text-base font-bold text-stone-900 flex items-center justify-center gap-2">
              <Radio className="w-4 h-4 text-rose-500 animate-pulse" />
              <span>{experiment?.targetServiceName || 'Payment Service'}</span>
            </p>
            <span className="text-xs text-rose-600 font-mono font-medium block">
              {experiment?.customFault
                ? `Custom: ${experiment?.customFault.name} (${experiment?.customCategory || experiment?.customFault.categoryDisplay || experiment?.customFault.category})`
                : experiment?.faultType}
            </span>
            {experiment?.customFault?.parameters && (
              <span className="text-[10px] text-stone-400 font-mono block">
                {Object.entries(experiment.customFault.parameters)
                  .map(([k, v]) => `${k}: ${v}`)
                  .join(' • ')}
              </span>
            )}
          </div>

          <div className="space-y-1 pt-4 sm:pt-0">
            <span className="text-[10px] uppercase font-mono text-stone-400">Elapsed Experiment Time</span>
            <p className="text-3xl font-extrabold font-mono text-brand-primary">
              {formatSeconds(elapsed)}
            </p>
            <span className="text-[11px] text-stone-400 font-mono">Window: {duration}s Total</span>
          </div>

          <div className="space-y-1 pt-4 sm:pt-0">
            <span className="text-[10px] uppercase font-mono text-stone-400">Remaining Teardown Window</span>
            <p className={`text-3xl font-extrabold font-mono ${remaining === 0 ? 'text-emerald-600' : 'text-stone-800'}`}>
              {formatSeconds(remaining)}
            </p>
            <span className="text-[11px] text-stone-400 font-mono">
              {remaining === 0 ? 'Recovery Completed' : 'Configured Window'}
            </span>
          </div>
        </div>

        <div className="w-full h-2 rounded-full bg-stone-100 mt-6 overflow-hidden">
          <div
            className={`h-full transition-all duration-1000 ${
              remaining === 0 ? 'bg-emerald-500' : 'bg-gradient-to-r from-brand-primary via-amber-500 to-rose-500'
            }`}
            style={{ width: `${(elapsed / duration) * 100}%` }}
          />
        </div>
      </div>

      {/* FAULT INJECTION DEPENDENCY GRAPH VISUALIZATION */}
      <Card className="overflow-hidden border border-stone-200 shadow-elevated">
        <CardHeader className="bg-stone-50 border-b border-stone-200">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <GitFork className="w-4 h-4 text-brand-primary rotate-90" />
                <span>Fault Injection Dependency Graph</span>
                <span className="text-xs font-mono font-normal text-stone-400">
                  (Blast Radius Traversal)
                </span>
              </CardTitle>
              <CardDescription>
                Live topological failure cascade: Target service highlighted in red; downstream callers and connecting edges progressively traversed. Unaffected services remain healthy.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                variant={isRunning ? 'running' : isRecovered ? 'healthy' : 'critical'}
                size="sm"
              >
                {isRunning
                  ? '● TRAVERSING BLAST RADIUS'
                  : isRecovered
                  ? 'RECOVERED — IMPACT PRESERVED'
                  : (experiment?.status || 'COMPLETED').toUpperCase() + ' — IMPACT PRESERVED'}
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <DependencyGraph
            initialNodes={graphData.nodes}
            initialEdges={graphData.edges}
            servicesData={services}
            activeExperiment={experiment}
            elapsed={elapsed}
            height="h-[560px]"
            showControls={true}
          />
        </CardContent>
      </Card>

      {/* LIVE EVENT LOG & TELEMETRY TIMELINE */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Live Signal Timeline</CardTitle>
              <CardDescription>Chronological sequence of fault injection events and downstream telemetry</CardDescription>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono text-stone-500">
              <span className={`w-2 h-2 rounded-full ${isRunning ? 'bg-rose-500 animate-pulse' : 'bg-emerald-500'}`} />
              <span>{isRunning ? 'Telemetry Live Stream Active' : 'Teardown Completed'}</span>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="relative pl-6 space-y-4 before:content-[''] before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-stone-200">
            {timeline.map((step, idx) => (
              <div key={idx} className="relative group">
                <div className={`absolute -left-[19px] top-1 w-3.5 h-3.5 rounded-full ring-4 ${
                  step.type === 'critical' ? 'bg-rose-500 ring-rose-100' : step.type === 'warning' ? 'bg-amber-500 ring-amber-100' : 'bg-teal-500 ring-teal-100'
                }`} />
                <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-mono text-[11px] font-semibold text-stone-700">{step.time}</span>
                      <span className="font-semibold text-stone-900">{step.event}</span>
                    </div>
                    <p className="text-[11px] text-stone-500 font-mono leading-relaxed">{step.detail}</p>
                  </div>
                  <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-md border uppercase shrink-0 ${
                    step.type === 'critical' ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-white text-stone-500 border-stone-200'
                  }`}>
                    {step.badge}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* POST-EXPERIMENT ACTION BAR */}
      {!isRunning && (
        <div className="p-5 rounded-2xl bg-white border border-stone-200 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-card">
          <div>
            <h4 className="text-sm font-bold text-stone-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              <span>
                {isRecovered
                  ? 'Experiment Recovered — Impact Preserved'
                  : experiment?.result === 'Stopped by Operator'
                  ? 'Experiment Stopped — Impact Preserved'
                  : 'Experiment Window Ended — Impact Preserved'}
              </span>
            </h4>
            <p className="text-xs text-stone-500 mt-0.5">
              {experiment?.result || 'Chaos injection completed and service recovered.'}
              {' Final blast radius topology is preserved above for inspection and root-cause analysis.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/analysis/impact">
              <Button variant="secondary" size="sm" icon={Zap}>
                View Impact Blast Radius
              </Button>
            </Link>
            <Link to="/remediation">
              <Button variant="primary" size="sm" icon={Sparkles}>
                Review AI Remediation →
              </Button>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
