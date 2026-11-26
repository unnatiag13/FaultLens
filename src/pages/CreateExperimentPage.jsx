import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { PageHeader } from '../components/layout/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select, Textarea } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { experimentService } from '../services/experimentService';
import { applicationService } from '../services/applicationService';
import {
  Flame,
  AlertTriangle,
  Radio,
  Clock,
  Shield,
  Layers,
  CheckCircle2,
  ArrowRight,
  Server,
  Sliders,
  Cpu,
  WifiOff,
  Activity,
  Database,
  Skull
} from 'lucide-react';

export function CreateExperimentPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { applications, selectedApp } = useApp();
  const { addToast } = useToast();

  const queryParams = new URLSearchParams(location.search);
  const initialTargetService = queryParams.get('targetService') || '';
  const initialFault = queryParams.get('fault') || 'Service Failure';

  const [applicationId, setApplicationId] = useState(selectedApp?.id || '');
  const [targetServiceId, setTargetServiceId] = useState(initialTargetService);
  const [faultType, setFaultType] = useState(initialFault);
  const [duration, setDuration] = useState('60');
  const [severity, setSeverity] = useState('High');
  const [description, setDescription] = useState('Simulate a payment service outage in the staging sandbox to observe checkout failure cascades.');
  const [services, setServices] = useState([]);
  const [existingExperiments, setExistingExperiments] = useState([]);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);

  // Custom Fault specific states
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState('process_termination');
  const [customSignal, setCustomSignal] = useState('SIGTERM');
  const [customLatency, setCustomLatency] = useState('1500');
  const [customPacketLoss, setCustomPacketLoss] = useState('20');
  const [customHttpCode, setCustomHttpCode] = useState('503');
  const [customErrorRate, setCustomErrorRate] = useState('50');
  const [customResourceType, setCustomResourceType] = useState('CPU');
  const [customIntensity, setCustomIntensity] = useState('75');
  const [customDbIssue, setCustomDbIssue] = useState('Connection Pool Saturation');
  const [customHypothesis, setCustomHypothesis] = useState('');
  const [customSandbox, setCustomSandbox] = useState(true);

  // Load existing experiments to check for duplicate running targets
  useEffect(() => {
    async function loadExps() {
      try {
        const exps = await experimentService.getExperiments();
        setExistingExperiments(exps || []);
      } catch (err) {
        console.error('Failed to load existing experiments', err);
      }
    }
    loadExps();
  }, []);

  useEffect(() => {
    async function loadAppServices() {
      try {
        const srvs = await applicationService.getServices(applicationId);
        setServices(srvs || []);

        if (srvs && srvs.length > 0 && !srvs.find((s) => s.id === targetServiceId)) {
          setTargetServiceId(srvs[0].id);
        } else if (!srvs || srvs.length === 0) {
          setTargetServiceId('');
        }
      } catch (e) {
        console.error('Failed to load services', e);
        setServices([]);
        setTargetServiceId('');
      }
    }

    if (applicationId) {
      loadAppServices();
    } else {
      setServices([]);
      setTargetServiceId('');
    }
  }, [applicationId]);

  const selectedTargetService = services.find((s) => s.id === targetServiceId);
  const selectedAppObj = applications.find((a) => a.id === applicationId) || selectedApp;

  // Duplicate running check: Block if target service already has a Running experiment
  const activeRunningExperiment = existingExperiments.find(
    (exp) => exp.targetServiceId === targetServiceId && exp.status === 'Running'
  );

  // Custom fault validation rules
  const customNameValid = /^[A-Za-z0-9 _-]{3,60}$/.test(customName.trim());
  const customHypothesisValid = customHypothesis.trim().length >= 15;
  const durationNum = Number(duration);
  const customDurationValid = !isNaN(durationNum) && durationNum >= 1 && durationNum <= 600;

  let categoryParamsValid = true;
  let categoryErrorMsg = '';

  if (customCategory === 'process_termination') {
    categoryParamsValid = ['SIGTERM', 'SIGKILL'].includes(customSignal);
    if (!categoryParamsValid) categoryErrorMsg = 'Signal must be SIGTERM or SIGKILL.';
  } else if (customCategory === 'network_latency') {
    const lat = Number(customLatency);
    categoryParamsValid = !isNaN(lat) && lat >= 50 && lat <= 10000;
    if (!categoryParamsValid) categoryErrorMsg = 'Latency must be between 50 and 10,000 ms.';
  } else if (customCategory === 'packet_loss') {
    const loss = Number(customPacketLoss);
    categoryParamsValid = !isNaN(loss) && loss >= 1 && loss <= 100;
    if (!categoryParamsValid) categoryErrorMsg = 'Packet loss percentage must be between 1 and 100%.';
  } else if (customCategory === 'http_error') {
    const code = Number(customHttpCode);
    const rate = Number(customErrorRate);
    const codeValid = [400, 404, 429, 500, 502, 503, 504].includes(code);
    const rateValid = !isNaN(rate) && rate >= 1 && rate <= 100;
    categoryParamsValid = codeValid && rateValid;
    if (!codeValid) categoryErrorMsg = 'Status code must be 400, 404, 429, 500, 502, 503, or 504.';
    else if (!rateValid) categoryErrorMsg = 'Error rate must be between 1 and 100%.';
  } else if (customCategory === 'resource_exhaustion') {
    const intens = Number(customIntensity);
    const typeValid = ['CPU', 'Memory'].includes(customResourceType);
    const intensValid = !isNaN(intens) && intens >= 10 && intens <= 100;
    categoryParamsValid = typeValid && intensValid;
    if (!intensValid) categoryErrorMsg = 'Resource intensity must be between 10 and 100%.';
  } else if (customCategory === 'database_issues') {
    categoryParamsValid = Boolean(customDbIssue);
  }

  const isCustom = faultType === 'custom';

  const isFormValid =
    Boolean(applicationId) &&
    Boolean(targetServiceId) &&
    Boolean(selectedTargetService) &&
    !activeRunningExperiment &&
    (!isCustom
      ? durationNum >= 1
      : customNameValid &&
        customHypothesisValid &&
        customDurationValid &&
        customSandbox &&
        categoryParamsValid);

  // Build category parameters payload
  const buildCustomParameters = () => {
    switch (customCategory) {
      case 'process_termination':
        return { signal: customSignal };
      case 'network_latency':
        return { latencyMs: Number(customLatency) };
      case 'packet_loss':
        return { packetLossPercent: Number(customPacketLoss) };
      case 'http_error':
        return { httpCode: Number(customHttpCode), errorRate: Number(customErrorRate) };
      case 'resource_exhaustion':
        return { resourceType: customResourceType, intensity: Number(customIntensity) };
      case 'database_issues':
        return { issueType: customDbIssue };
      default:
        return {};
    }
  };

  const handleReview = (e) => {
    e.preventDefault();
    setHasInteracted(true);
    if (!isFormValid) return;
    setShowConfirmModal(true);
  };

  const handleExecuteExperiment = async () => {
    setIsSubmitting(true);
    try {
      let payload;

      if (isCustom) {
        const params = buildCustomParameters();
        payload = {
          name: customName.trim(),
          applicationId,
          applicationName: selectedAppObj?.name || 'Application',
          targetServiceId,
          targetServiceName: selectedTargetService?.name || 'Service',
          faultType: 'custom',
          severity,
          duration: Number(duration),
          description: customHypothesis.trim(),
          custom_fault: {
            name: customName.trim(),
            category: customCategory,
            parameters: params,
            hypothesis: customHypothesis.trim(),
            sandboxIsolated: customSandbox,
          },
        };
      } else {
        // Built-in faults: send payload unchanged exactly as today
        payload = {
          name: `${selectedTargetService?.name || 'Service'} ${faultType} Simulation`,
          applicationId,
          applicationName: selectedAppObj?.name || 'Application',
          targetServiceId,
          targetServiceName: selectedTargetService?.name || 'Service',
          faultType,
          severity,
          duration: Number(duration),
          description,
        };
      }

      const newExp = await experimentService.createExperiment(payload);

      addToast('Experiment Injected', `Chaos injection running on ${newExp.targetServiceName}`, 'success');
      setShowConfirmModal(false);
      navigate(`/experiments/${newExp.id}`);
    } catch (err) {
      addToast('Execution Failed', err.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const categoryLabels = {
    process_termination: 'Process Termination (SIGTERM/SIGKILL)',
    network_latency: 'Network Latency (50-10,000 ms)',
    packet_loss: 'Packet Loss (1-100 %)',
    http_error: 'HTTP Error (400, 404, 429, 500, 502, 503, 504)',
    resource_exhaustion: 'Resource Exhaustion (CPU/Memory Pressure)',
    database_issues: 'Database Issues (Pool Saturation / Timeout)',
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <PageHeader
        title="Create Controlled Experiment"
        subtitle="Configure an isolated resilience test to evaluate failure cascades, circuit-breaker fallbacks, and recovery behavior."
        breadcrumbs={[
          { label: 'Experiments', to: '/experiments' },
          { label: 'New Experiment' }
        ]}
      />

      {/* Duplicate Running Target Alert */}
      {activeRunningExperiment && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-semibold text-rose-900">
              Active Experiment Already Running on Target
            </p>
            <p className="text-rose-700">
              Target service <strong>{selectedTargetService?.name || targetServiceId}</strong> is already undergoing active chaos in experiment <strong>{activeRunningExperiment.id}</strong>. Stop or complete the active experiment before starting a new one.
            </p>
          </div>
        </div>
      )}

      <form onSubmit={handleReview} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Experiment Scope & Target</CardTitle>
            <CardDescription>
              Select the application boundary and target microservice container.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <Select
              label="Application"
              value={applicationId}
              onChange={(e) => setApplicationId(e.target.value)}
              options={applications.map((a) => ({ value: a.id, label: a.name }))}
            />

            <Select
              label="Target Service"
              value={targetServiceId}
              onChange={(e) => setTargetServiceId(e.target.value)}
              options={services.map((s) => ({
                value: s.id,
                label: `${s.name} (${s.type} • Port ${s.port})`
              }))}
            />

            <Select
              label="Fault Type"
              value={faultType}
              onChange={(e) => setFaultType(e.target.value)}
              options={[
                { value: 'Service Failure', label: 'Service Failure (SIGTERM Process Termination)' },
                { value: 'High Latency', label: 'High Latency (1500ms Synthetic TCP Delay)' },
                { value: 'HTTP/API Failure', label: 'HTTP/API Failure (503 Service Unavailable Intermittent)' },
                { value: 'Database Failure', label: 'Database Failure (Connection Pool Saturation)' },
                { value: 'custom', label: 'Custom Fault Injection (Define your own)' },
              ]}
            />

            {/* CUSTOM FAULT CONFIGURATION SECTION */}
            {isCustom && (
              <div className="p-4 rounded-xl bg-stone-50 border border-stone-300 space-y-4 animate-in fade-in duration-200">
                <div className="flex items-center gap-2 pb-2 border-b border-stone-200">
                  <Sliders className="w-4 h-4 text-brand-primary" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-stone-700">
                    Custom Fault Parameters
                  </span>
                </div>

                {/* Custom Name */}
                <Input
                  label="Fault Name *"
                  placeholder="e.g. Ingress Socket Drop or Redis Write Timeout"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  error={
                    (hasInteracted || customName) && !customNameValid
                      ? 'Name must be 3-60 characters and contain only letters, numbers, spaces, hyphens, or underscores.'
                      : undefined
                  }
                  helperText="Alphanumeric, spaces, hyphens, underscores (3-60 chars)"
                />

                {/* Category Selection */}
                <Select
                  label="Fault Category *"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  options={[
                    { value: 'process_termination', label: 'Process Termination (SIGTERM/SIGKILL)' },
                    { value: 'network_latency', label: 'Network Latency (50-10,000 ms)' },
                    { value: 'packet_loss', label: 'Packet Loss (1-100 %)' },
                    { value: 'http_error', label: 'HTTP Error (400, 404, 429, 500, 502, 503, 504)' },
                    { value: 'resource_exhaustion', label: 'Resource Exhaustion (CPU/Memory Pressure)' },
                    { value: 'database_issues', label: 'Database Issues (Connection Pool / Timeout)' },
                  ]}
                />

                {/* CATEGORY SPECIFIC PARAMETERS */}
                {customCategory === 'process_termination' && (
                  <div className="p-3 bg-white rounded-lg border border-stone-200 space-y-2">
                    <Select
                      label="Termination Signal *"
                      value={customSignal}
                      onChange={(e) => setCustomSignal(e.target.value)}
                      options={[
                        { value: 'SIGTERM', label: 'SIGTERM (Graceful Process Termination Request)' },
                        { value: 'SIGKILL', label: 'SIGKILL (Immediate Process Kill)' },
                      ]}
                    />
                  </div>
                )}

                {customCategory === 'network_latency' && (
                  <div className="p-3 bg-white rounded-lg border border-stone-200 space-y-2">
                    <Input
                      label="Injected Latency (ms) *"
                      type="number"
                      min="50"
                      max="10000"
                      step="50"
                      value={customLatency}
                      onChange={(e) => setCustomLatency(e.target.value)}
                      error={
                        (hasInteracted || customLatency) && (Number(customLatency) < 50 || Number(customLatency) > 10000)
                          ? 'Latency must be between 50 and 10,000 ms.'
                          : undefined
                      }
                      helperText="Synthetic TCP socket read delay (50 - 10,000 ms)"
                    />
                  </div>
                )}

                {customCategory === 'packet_loss' && (
                  <div className="p-3 bg-white rounded-lg border border-stone-200 space-y-2">
                    <Input
                      label="Packet Loss Rate (%) *"
                      type="number"
                      min="1"
                      max="100"
                      step="1"
                      value={customPacketLoss}
                      onChange={(e) => setCustomPacketLoss(e.target.value)}
                      error={
                        (hasInteracted || customPacketLoss) && (Number(customPacketLoss) < 1 || Number(customPacketLoss) > 100)
                          ? 'Packet loss rate must be between 1% and 100%.'
                          : undefined
                      }
                      helperText="Percentage of dropped incoming/outgoing TCP packets (1 - 100%)"
                    />
                  </div>
                )}

                {customCategory === 'http_error' && (
                  <div className="p-3 bg-white rounded-lg border border-stone-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Select
                      label="HTTP Status Code *"
                      value={customHttpCode}
                      onChange={(e) => setCustomHttpCode(e.target.value)}
                      options={[
                        { value: '400', label: '400 Bad Request' },
                        { value: '404', label: '404 Not Found' },
                        { value: '429', label: '429 Too Many Requests (Rate Limit)' },
                        { value: '500', label: '500 Internal Server Error' },
                        { value: '502', label: '502 Bad Gateway' },
                        { value: '503', label: '503 Service Unavailable' },
                        { value: '504', label: '504 Gateway Timeout' },
                      ]}
                    />
                    <Input
                      label="Error Injection Rate (%) *"
                      type="number"
                      min="1"
                      max="100"
                      step="5"
                      value={customErrorRate}
                      onChange={(e) => setCustomErrorRate(e.target.value)}
                      error={
                        (hasInteracted || customErrorRate) && (Number(customErrorRate) < 1 || Number(customErrorRate) > 100)
                          ? 'Rate must be between 1% and 100%.'
                          : undefined
                      }
                      helperText="Percentage of responses returning status code (1 - 100%)"
                    />
                  </div>
                )}

                {customCategory === 'resource_exhaustion' && (
                  <div className="p-3 bg-white rounded-lg border border-stone-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Select
                      label="Resource Type *"
                      value={customResourceType}
                      onChange={(e) => setCustomResourceType(e.target.value)}
                      options={[
                        { value: 'CPU', label: 'CPU Core Utilization' },
                        { value: 'Memory', label: 'RAM / Heap Pressure' },
                      ]}
                    />
                    <Input
                      label="Pressure Intensity (%) *"
                      type="number"
                      min="10"
                      max="100"
                      step="5"
                      value={customIntensity}
                      onChange={(e) => setCustomIntensity(e.target.value)}
                      error={
                        (hasInteracted || customIntensity) && (Number(customIntensity) < 10 || Number(customIntensity) > 100)
                          ? 'Intensity must be between 10% and 100%.'
                          : undefined
                      }
                      helperText="Synthetic load level (10 - 100%)"
                    />
                  </div>
                )}

                {customCategory === 'database_issues' && (
                  <div className="p-3 bg-white rounded-lg border border-stone-200 space-y-2">
                    <Select
                      label="Database Fault Mode *"
                      value={customDbIssue}
                      onChange={(e) => setCustomDbIssue(e.target.value)}
                      options={[
                        { value: 'Connection Pool Saturation', label: 'Connection Pool Saturation (Exhaust Max Connections)' },
                        { value: 'Query Timeout', label: 'Query Execution Timeout (>3000ms Lock)' },
                        { value: 'Table Lock Contention', label: 'Exclusive Table Lock Contention' },
                      ]}
                    />
                  </div>
                )}

                {/* Custom Hypothesis / Description */}
                <Textarea
                  label="Experiment Hypothesis & Description *"
                  rows={3}
                  value={customHypothesis}
                  onChange={(e) => setCustomHypothesis(e.target.value)}
                  placeholder="Describe expected caller behavior, e.g.: Test whether API Gateway gracefully returns cached response when Order Service encounters 429 throttling."
                  error={
                    (hasInteracted || customHypothesis) && !customHypothesisValid
                      ? 'Hypothesis must be at least 15 characters describing the expected outcome.'
                      : undefined
                  }
                  helperText="Minimum 15 characters"
                />

                {/* Sandbox Checkbox */}
                <div className="flex items-start gap-2.5 pt-1">
                  <input
                    id="sandbox-checkbox"
                    type="checkbox"
                    checked={customSandbox}
                    onChange={(e) => setCustomSandbox(e.target.checked)}
                    className="mt-0.5 rounded border-stone-300 text-brand-primary focus:ring-brand-primary cursor-pointer"
                  />
                  <label htmlFor="sandbox-checkbox" className="text-xs text-stone-700 cursor-pointer leading-tight">
                    <strong className="font-semibold text-stone-900">Runs only inside sandbox</strong>
                    <span className="block text-[11px] text-stone-500 mt-0.5">
                      Enforce isolation: synthetic faults are strictly confined to the selected application boundary.
                    </span>
                  </label>
                </div>
                {!customSandbox && (
                  <p className="text-xs text-rose-600 font-medium">
                    Sandbox boundary confirmation is required for all custom fault injections.
                  </p>
                )}
              </div>
            )}

            {/* DURATION & SEVERITY */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {isCustom ? (
                <Input
                  label="Duration (seconds) *"
                  type="number"
                  min="1"
                  max="600"
                  step="10"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  error={
                    (hasInteracted || duration) && !customDurationValid
                      ? 'Custom fault duration must be between 1 and 600 seconds.'
                      : undefined
                  }
                  helperText="Maximum allowed duration: 600s (10 min)"
                />
              ) : (
                <Select
                  label="Duration"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  options={[
                    { value: '30', label: '30 seconds' },
                    { value: '60', label: '60 seconds (Standard)' },
                    { value: '90', label: '90 seconds' },
                    { value: '120', label: '120 seconds' },
                  ]}
                />
              )}

              <Select
                label="Severity"
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
                options={[
                  { value: 'Low', label: 'Low (Mild perturbation)' },
                  { value: 'Medium', label: 'Medium (Intermittent degradation)' },
                  { value: 'High', label: 'High (Total process outage)' },
                  { value: 'Critical', label: 'Critical (Multi-node cascade)' },
                ]}
              />
            </div>

            {/* Built-in Fault Description (Only shown for built-in faults) */}
            {!isCustom && (
              <Textarea
                label="Description & Hypothesis"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Verify that Order Service falls back to async dead-letter queue without dropping checkout transactions."
              />
            )}

            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1 text-xs">
              <div className="flex items-center gap-2 text-emerald-800 font-semibold">
                <Shield className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Sandbox Boundary Verification</span>
              </div>
              <p className="text-emerald-700 text-[11px] leading-relaxed">
                Experiments should run only in the configured isolated environment. FaultLens automatically confirms Docker container sandbox markers before transmitting fault signals.
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="flex items-center justify-end gap-3">
          <Link to="/experiments">
            <Button variant="outline" size="md">
              Cancel
            </Button>
          </Link>
          <Button
            type="submit"
            variant="primary"
            size="md"
            icon={ArrowRight}
            disabled={!isFormValid || Boolean(activeRunningExperiment)}
          >
            Review Experiment
          </Button>
        </div>
      </form>

      {/* CONFIRMATION MODAL */}
      <Modal
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        title="Confirm Chaos Experiment Execution"
        subtitle="Review parameters before initiating synthetic failure injection."
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="outline" size="sm" onClick={() => setShowConfirmModal(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              icon={Flame}
              onClick={handleExecuteExperiment}
              isLoading={isSubmitting}
            >
              Run Experiment
            </Button>
          </div>
        }
      >
        <div className="space-y-4 text-xs font-mono">
          <p className="text-stone-600 font-sans text-xs">
            You are about to run:
          </p>

          <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
            <div className="flex justify-between">
              <span className="text-stone-400">Application:</span>
              <span className="text-stone-800 font-semibold">{selectedAppObj?.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-400">Target Service:</span>
              <span className="text-rose-600 font-semibold">{selectedTargetService?.name || 'Payment Service'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-400">Fault Type:</span>
              <span className="text-stone-700 font-semibold">
                {isCustom ? `Custom: ${customName}` : faultType}
              </span>
            </div>
            {isCustom && (
              <>
                <div className="flex justify-between">
                  <span className="text-stone-400">Category:</span>
                  <span className="text-brand-primary">{categoryLabels[customCategory] || customCategory}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-400">Parameters:</span>
                  <span className="text-stone-800">
                    {customCategory === 'process_termination' && `Signal: ${customSignal}`}
                    {customCategory === 'network_latency' && `Delay: ${customLatency}ms`}
                    {customCategory === 'packet_loss' && `Loss: ${customPacketLoss}%`}
                    {customCategory === 'http_error' && `Status ${customHttpCode} @ ${customErrorRate}%`}
                    {customCategory === 'resource_exhaustion' && `${customResourceType} @ ${customIntensity}%`}
                    {customCategory === 'database_issues' && customDbIssue}
                  </span>
                </div>
              </>
            )}
            <div className="flex justify-between">
              <span className="text-stone-400">Duration:</span>
              <span className="text-stone-700">{duration} seconds</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-400">Severity:</span>
              <span className="text-rose-600 font-bold">{severity}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-400">Sandbox Isolation:</span>
              <span className="text-emerald-600 font-semibold">Confirmed Active</span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
            <span className="text-[11px] leading-relaxed">
              <strong>Warning:</strong> This experiment will intentionally introduce a controlled failure in the configured environment.
            </span>
          </div>
        </div>
      </Modal>
    </div>
  );
}
