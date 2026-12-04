import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/layout/PageHeader';
import { DependencyGraph } from '../components/graph/DependencyGraph';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { LoadingSpinner } from '../components/ui/Loading';
import { ErrorState } from '../components/ui/ErrorState';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { applicationService } from '../services/applicationService';
import { experimentService } from '../services/experimentService';
import { analysisService } from '../services/analysisService';
import {
  Layers,
  Server,
  Flame,
  AlertTriangle,
  ArrowRight,
  PlusCircle,
  Sparkles,
  ExternalLink
} from 'lucide-react';

export function DashboardPage() {
  const { applications, selectedApp } = useApp();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [graphData, setGraphData] = useState({ nodes: [], edges: [] });
  const [services, setServices] = useState([]);
  const [recentExperiments, setRecentExperiments] = useState([]);
  const [rootCause, setRootCause] = useState(null);
  const [rootCauseError, setRootCauseError] = useState('');

  useEffect(() => {
    let isMounted = true;
    async function loadDashboardData() {
      setLoading(true);
      setDashboardError('');
      try {
        if (!selectedApp) {
          setGraphData({ nodes: [], edges: [] });
          setServices([]);
          setRecentExperiments([]);
          setRootCause(null);
          setRootCauseError('');
          setDashboardError('');
          return;
        }

        const [deps, srvs, exps] = await Promise.all([
          applicationService.getDependencies(selectedApp.id),
          applicationService.getServices(selectedApp.id),
          experimentService.getExperiments(selectedApp.id),
        ]);

        if (isMounted) {
          setGraphData(deps);
          setServices(srvs);
          setRecentExperiments(exps);
          setRootCause(null);
          setRootCauseError('');
        }

        if (exps[0]?.id) {
          try {
            const analysis = await analysisService.getRootCauseAnalysis(exps[0].id);
            if (isMounted) setRootCause(analysis);
          } catch (err) {
            console.error('Failed to load dashboard root cause data', err);
            if (isMounted) setRootCauseError(err.message || 'Root cause analysis is unavailable.');
          }
        }
      } catch (err) {
        console.error('Failed to load dashboard data', err);
        if (isMounted) setDashboardError(err.message || 'Failed to load dashboard data.');
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadDashboardData();
    return () => {
      isMounted = false;
    };
  }, [selectedApp?.id, reloadKey]);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  const healthyCount = services.filter((s) => s.status === 'healthy').length;
  const degradedCount = services.filter((s) => s.status === 'degraded' || s.status === 'warning').length;
  const failedCount = services.filter((s) => s.status === 'critical' || s.status === 'failed').length;
  const totalServices = services.length;
  const activeAnomalyCount = degradedCount + failedCount;
  const completedExperimentCount = recentExperiments.filter(
    (experiment) => experiment.status?.toLowerCase() === 'completed'
  ).length;
  const healthStatus = totalServices === 0
    ? 'No services discovered'
    : failedCount > 0
      ? 'Critical'
      : degradedCount > 0
        ? 'Degraded'
        : 'Healthy';
  const healthVariant = totalServices === 0
    ? 'neutral'
    : failedCount > 0
      ? 'critical'
      : degradedCount > 0
        ? 'warning'
        : 'healthy';

  if (loading) {
    return (
      <div className="py-24">
        <LoadingSpinner message="Aggregating cluster telemetry and dependency graph topology..." size="lg" />
      </div>
    );
  }

  if (dashboardError) {
    return (
      <div className="max-w-3xl mx-auto py-12">
        <ErrorState
          title="Dashboard data unavailable"
          message={dashboardError}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title={`${getGreeting()}, ${user?.name ? user.name.split(' ')[0] : 'Developer'}`}
        subtitle="FaultLens System Overview — Continuous dependency mapping and resilience evaluation in isolated environments."
        badge={
          <Badge variant={healthVariant} size="sm">
            {healthStatus}
          </Badge>
        }
        actions={
          <div className="flex items-center gap-2">
            <Link to="/applications/new">
              <Button variant="secondary" size="sm" icon={PlusCircle}>
                Connect App
              </Button>
            </Link>
            <Link to="/experiments/new">
              <Button variant="primary" size="sm" icon={Flame}>
                New Experiment
              </Button>
            </Link>
          </div>
        }
      />

      {/* 4 SUMMARY STAT CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Applications */}
        <div className="bg-white border border-stone-200 rounded-2xl p-4 flex items-center justify-between shadow-card">
          <div>
            <span className="text-xs text-stone-500 font-medium">Applications</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold font-mono text-stone-900">{applications.length}</span>
              <span className="text-[11px] text-stone-400 font-mono">connected</span>
            </div>
            <p className="text-[10px] text-stone-500 mt-1 font-mono font-medium">Across all environments</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-200 flex items-center justify-center text-brand-primary">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        {/* Services */}
        <div className="bg-white border border-stone-200 rounded-2xl p-4 flex items-center justify-between shadow-card">
          <div>
            <span className="text-xs text-stone-500 font-medium">Services Discovered</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold font-mono text-stone-900">{totalServices}</span>
              <span className="text-[11px] text-stone-400 font-mono">in selected app</span>
            </div>
            <p className="text-[10px] text-brand-teal mt-1 font-mono font-medium">{graphData.edges.length} Dependencies</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-brand-teal">
            <Server className="w-5 h-5" />
          </div>
        </div>

        {/* Experiments */}
        <div className="bg-white border border-stone-200 rounded-2xl p-4 flex items-center justify-between shadow-card">
          <div>
            <span className="text-xs text-stone-500 font-medium">Resilience Tests</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold font-mono text-stone-900">{completedExperimentCount}</span>
              <span className="text-[11px] text-stone-400 font-mono">completed</span>
            </div>
            <p className="text-[10px] text-stone-500 mt-1 font-mono font-medium">{recentExperiments.length} total runs</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-500">
            <Flame className="w-5 h-5" />
          </div>
        </div>

        {/* Active Issues */}
        <div className="bg-gradient-to-br from-orange-50 via-amber-50 to-orange-100/80 border border-orange-200 rounded-2xl p-4 flex items-center justify-between shadow-card">
          <div>
            <span className="text-xs text-stone-600 font-medium">Active Anomalies</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold font-mono text-brand-primary">{activeAnomalyCount}</span>
              <span className="text-[11px] text-stone-500 font-mono">degraded or failed</span>
            </div>
            <p className="text-[10px] text-orange-700 mt-1 font-mono font-medium">{degradedCount} degraded · {failedCount} failed</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-white/80 border border-orange-200 flex items-center justify-center text-brand-primary shadow-sm">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* APPLICATION HEALTH BREAKDOWN CARD */}
      <div className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 shadow-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-stone-100">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-stone-900">
                Application Health: {selectedApp?.name || 'No application selected'}
              </h3>
              <Badge variant={healthVariant} size="sm">
                {healthStatus}
              </Badge>
            </div>
            <p className="text-xs text-stone-500 mt-0.5">
              Target microservices topology{selectedApp?.environment ? ` running in ${selectedApp.environment}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <span className="text-stone-600">{healthyCount} Healthy</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              <span className="text-amber-700">{degradedCount} Degraded</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              <span className="text-rose-700">{failedCount} Failed</span>
            </div>
            <div className="pl-2 border-l border-stone-200 text-stone-400">
              Total: {totalServices} Services
            </div>
          </div>
        </div>

        {/* Visual Multi-Segment Health Bar */}
        <div className="w-full h-2.5 rounded-full bg-stone-100 mt-4 overflow-hidden flex">
          <div
            className="h-full bg-emerald-500 transition-all duration-500"
            style={{ width: `${totalServices ? (healthyCount / totalServices) * 100 : 0}%` }}
            title={`${healthyCount} Healthy Services`}
          />
          <div
            className="h-full bg-amber-500 transition-all duration-500"
            style={{ width: `${totalServices ? (degradedCount / totalServices) * 100 : 0}%` }}
            title={`${degradedCount} Degraded Services`}
          />
          <div
            className="h-full bg-rose-500 transition-all duration-500"
            style={{ width: `${totalServices ? (failedCount / totalServices) * 100 : 0}%` }}
            title={`${failedCount} Failed Services`}
          />
        </div>
      </div>

      {/* CENTRAL VISUAL COMPONENT: APPLICATION DEPENDENCY MAP */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-stone-900 tracking-tight flex items-center gap-2">
              <span>Application Dependency Map</span>
              <span className="text-[10px] font-mono uppercase bg-teal-50 px-2 py-0.5 rounded-md text-brand-teal border border-teal-200">
                Interactive Graph
              </span>
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Select any node to inspect live telemetry, socket relationships, or trigger isolated chaos tests.
            </p>
          </div>

          <Link
            to={selectedApp ? `/applications/${selectedApp.id}/graph` : '/applications'}
            className="text-xs font-mono text-brand-teal hover:underline flex items-center gap-1"
          >
            <span>Full Canvas View</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Interactive React Flow Canvas */}
        <DependencyGraph
          initialNodes={graphData.nodes}
          initialEdges={graphData.edges}
          servicesData={services}
          height="h-[520px]"
        />
      </div>

      {/* LOWER SECTION: RECENT EXPERIMENTS & ACTIVE ANOMALIES */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Experiments Table */}
        <div className="lg:col-span-8 bg-white border border-stone-200 rounded-2xl p-5 shadow-card">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-stone-100">
            <div>
              <h3 className="text-sm font-semibold text-stone-900">Recent Controlled Experiments</h3>
              <p className="text-xs text-stone-500">Chaos fault simulations executed within the isolated sandbox</p>
            </div>
            <Link to="/experiments">
              <Button variant="ghost" size="sm">
                View All
              </Button>
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="border-b border-stone-200 text-stone-400 text-[11px]">
                  <th className="pb-2.5 font-medium">Experiment</th>
                  <th className="pb-2.5 font-medium">Target Service</th>
                  <th className="pb-2.5 font-medium">Fault Type</th>
                  <th className="pb-2.5 font-medium">Status</th>
                  <th className="pb-2.5 font-medium text-right">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {recentExperiments.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="py-6 text-center text-stone-400">No experiments for this application yet.</td>
                  </tr>
                ) : recentExperiments.slice(0, 4).map((exp) => (
                  <tr
                    key={exp.id}
                    onClick={() => navigate(`/experiments/${exp.id}`)}
                    className="hover:bg-stone-50 cursor-pointer transition-colors group"
                  >
                    <td className="py-3 font-sans font-medium text-stone-800 group-hover:text-brand-primary">
                      {exp.name}
                    </td>
                    <td className="py-3 text-stone-600">
                      {exp.targetServiceName}
                    </td>
                    <td className="py-3 text-stone-400 text-[11px]">
                      {exp.faultType}
                    </td>
                    <td className="py-3">
                      <Badge variant="completed" size="sm">
                        {exp.status}
                      </Badge>
                    </td>
                    <td className="py-3 text-right">
                      <span className={`text-[11px] font-semibold ${
                        exp.result.includes('Impact') ? 'text-rose-600' : 'text-amber-600'
                      }`}>
                        {exp.result}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* RCA & Remediation Quick Summary */}
        <div className="lg:col-span-4 space-y-4">
          {/* Active RCA Card */}
          <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-card space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-stone-100">
              <span className="text-[11px] font-mono uppercase text-rose-600 font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                Latest Root Cause
              </span>
              {rootCause && (
                <span className="text-[10px] font-mono text-stone-500 bg-stone-50 px-2 py-0.5 rounded-md border border-stone-200">
                  {rootCause.confidence || `${Math.round(rootCause.confidenceScore)}%`} Confidence
                </span>
              )}
            </div>

            <div>
              <h4 className="text-sm font-bold text-stone-900">
                {rootCause?.probableRootCause || (rootCauseError ? 'Root cause analysis unavailable' : 'No root cause analysis yet')}
              </h4>
              <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                {rootCause?.summary || rootCauseError || 'Run an experiment to generate root cause evidence for this application.'}
              </p>
            </div>

            <div className="pt-2 flex items-center justify-between">
              <Link
                to={rootCause?.experimentId ? `/analysis/root-cause/${rootCause.experimentId}` : '/analysis/root-cause'}
                className="text-xs text-brand-teal hover:underline font-mono font-medium"
              >
                View RCA Evidence →
              </Link>
              <Link to="/remediation">
                <Button variant="secondary" size="sm" icon={Sparkles}>
                  Remediate
                </Button>
              </Link>
            </div>
          </div>

          {/* Quick Actions Panel */}
          <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-card space-y-2.5">
            <h4 className="text-xs font-semibold text-stone-500 uppercase font-mono tracking-wider">
              Resilience Shortcuts
            </h4>
            <div className="space-y-2">
              <button
                onClick={() => navigate('/experiments/new?fault=Service+Failure')}
                className="w-full text-left p-2.5 rounded-xl bg-stone-50 hover:bg-orange-50/70 border border-stone-200 hover:border-orange-200 text-xs transition-colors flex items-center justify-between group"
              >
                <div>
                  <p className="font-semibold text-stone-800 group-hover:text-brand-primary">Inject Service Failure</p>
                  <p className="text-[10px] text-stone-400 font-mono">Process SIGTERM simulation</p>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-brand-primary" />
              </button>

              <button
                onClick={() => navigate('/analysis/root-cause')}
                className="w-full text-left p-2.5 rounded-xl bg-stone-50 hover:bg-teal-50/70 border border-stone-200 hover:border-teal-200 text-xs transition-colors flex items-center justify-between group"
              >
                <div>
                  <p className="font-semibold text-stone-800 group-hover:text-brand-teal">Review Root Cause</p>
                  <p className="text-[10px] text-stone-400 font-mono">Trace a recorded experiment</p>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-brand-teal" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
