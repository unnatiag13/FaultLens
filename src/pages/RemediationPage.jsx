import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/layout/PageHeader';
import { CodeDiffViewer } from '../components/remediation/CodeDiffViewer';
import { ReviewActionModal } from '../components/remediation/ReviewActionModal';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { LoadingSpinner } from '../components/ui/Loading';
import { ErrorState } from '../components/ui/ErrorState';
import { EmptyState } from '../components/ui/EmptyState';
import { useToast } from '../context/ToastContext';
import { remediationService } from '../services/remediationService';
import { experimentService } from '../services/experimentService';
import {
  ShieldAlert,
  UserCheck,
  FileCode,
  SlidersHorizontal,
  Sparkles
} from 'lucide-react';

export function RemediationPage() {
  const { addToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const queryExpId = searchParams.get('experimentId') || '';

  const [experiments, setExperiments] = useState([]);
  const [selectedExpId, setSelectedExpId] = useState(queryExpId);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewDecision, setReviewDecision] = useState('Approve');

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

  const loadRemediation = async (targetExpId = selectedExpId || queryExpId || null) => {
    setLoading(true);
    setError(null);
    try {
      const res = await remediationService.getRemediation(targetExpId);
      setData(res);
      if (res?.experimentId && res.experimentId !== selectedExpId) {
        setSelectedExpId(res.experimentId);
      }
    } catch (e) {
      console.error('Failed to load remediation', e);
      setError(e.message || 'Failed to generate remediation code patch from backend engine');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRemediation(selectedExpId || queryExpId || null);
  }, [selectedExpId]);

  const handleExperimentChange = (newExpId) => {
    setSelectedExpId(newExpId);
    setSearchParams(newExpId ? { experimentId: newExpId } : {});
  };

  const handleReviewSubmit = async ({ decision, notes, reviewerName }) => {
    const activeExpId = data?.experimentId || selectedExpId;
    try {
      const reviewRecord = await remediationService.submitDeveloperReview(activeExpId, {
        decision,
        notes,
        reviewerName,
      });

      addToast(
        `Review Recorded: ${decision}`,
        `Decision logged by ${reviewerName}. Status updated to "${reviewRecord.status}".`,
        decision === 'Approve' ? 'success' : decision === 'Reject' ? 'error' : 'info'
      );

      await loadRemediation(activeExpId);
    } catch (e) {
      addToast('Error', e.message, 'error');
    }
  };

  if (loading) {
    return (
      <div className="py-24">
        <LoadingSpinner message="Synthesizing architectural recommendation and generating code diff..." size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-4xl mx-auto py-12">
        <ErrorState
          title="Code Patch Generation Failed"
          message={error}
          onRetry={() => loadRemediation(selectedExpId || queryExpId || null)}
        />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-4xl mx-auto py-12">
        <EmptyState
          title="No Remediation Patch Available"
          message="No experiment record found to synthesize a resilience patch. Run a chaos experiment first."
          actionLabel="Create Chaos Test"
          onAction={() => navigate('/experiments/new')}
        />
      </div>
    );
  }

  const isApproved = data?.reviewStatus?.includes('Approved');
  const isRejected = data?.reviewStatus?.includes('Rejected');

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <PageHeader
        title="AI Remediation & Patch Review"
        subtitle="RCA-driven architectural resilience recommendations and multi-language code diffs for human developer evaluation."
        breadcrumbs={[
          { label: 'Platform', to: '/dashboard' },
          { label: 'Remediation' }
        ]}
        badge={
          <Badge variant="ai" size="sm">
            {data?.runtime || 'Automated Patch Generator'}
          </Badge>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {experiments.length > 0 && (
              <div className="flex items-center gap-1.5 bg-white border border-stone-200 rounded-xl px-2.5 py-1.5 text-xs font-mono shadow-sm">
                <SlidersHorizontal className="w-3.5 h-3.5 text-stone-400" />
                <span className="text-stone-400 text-[11px] hidden sm:inline">Experiment:</span>
                <select
                  value={selectedExpId || data?.experimentId || ''}
                  onChange={(e) => handleExperimentChange(e.target.value)}
                  className="bg-transparent text-stone-700 text-xs focus:outline-none cursor-pointer max-w-[200px] truncate"
                >
                  {experiments.map((exp) => (
                    <option key={exp.id} value={exp.id} className="bg-white text-stone-700">
                      {exp.targetServiceName || exp.name} ({exp.faultType})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <Button
              variant={isApproved ? 'secondary' : 'primary'}
              size="sm"
              icon={UserCheck}
              onClick={() => {
                setReviewDecision('Approve');
                setShowReviewModal(true);
              }}
            >
              {data?.reviewStatus === 'Pending Developer Review' ? 'Submit Developer Review' : 'Update Review'}
            </Button>
          </div>
        }
      />

      {/* MANDATORY DEVELOPER REVIEW REQUIRED SAFETY BANNER */}
      <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 shadow-card text-amber-900 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
          <div>
            <h4 className="font-bold text-amber-950 text-sm">Developer Review Required</h4>
            <p className="text-amber-800 mt-0.5 leading-relaxed">
              FaultLens provides recommendations and suggested patches for developer review. It does not autonomously modify production systems or commit to repositories.
            </p>
          </div>
        </div>

        <div className="shrink-0 font-mono text-[11px] bg-white px-3 py-1.5 rounded-xl border border-amber-200 text-amber-800 font-medium">
          Status: {data?.reviewStatus}
        </div>
      </div>

      {/* RECOMMENDATION DETAILS CARD */}
      <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-100">
          <div>
            <span className="text-[10px] font-mono uppercase text-stone-400 block">Root Cause Reference</span>
            <h3 className="text-base font-bold text-stone-900 mt-0.5">{data?.rootCause}</h3>
            <p className="text-xs text-stone-500 font-mono mt-0.5">
              Target: <span className="text-stone-700 font-semibold">{data?.targetService}</span> • Fault: <span className="text-amber-700 font-semibold">{data?.faultType}</span>
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Badge variant={data?.priority === 'HIGH' ? 'critical' : 'warning'} size="sm">
              Priority: {data?.priority || 'HIGH'}
            </Badge>
            <Badge variant="ai" size="sm">
              Confidence: {data?.confidence || 'High'}
            </Badge>
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-stone-600 font-mono">Recommended Action:</span>
          <p className="text-sm font-medium text-stone-900 leading-relaxed bg-stone-50 p-3.5 rounded-xl border border-stone-200">
            {data?.recommendedAction}
          </p>
        </div>

        <div className="space-y-1 text-xs text-stone-600 leading-relaxed font-mono">
          <span className="text-stone-700 block font-semibold text-[11px]">Architectural Rationale:</span>
          <p>{data?.rationale}</p>
        </div>
      </div>

      {/* GEMINI AI INSIGHTS (only present when the backend key is configured) */}
      {data?.aiEnhanced && data?.aiInsights && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-brand-primary" />
                  AI-Generated Configuration Notes
                </CardTitle>
                <CardDescription>
                  Produced by {data.aiInsights.model || 'Google Gemini'} for this specific fault and topology
                </CardDescription>
              </div>
              <Badge variant="ai" size="sm">Gemini Enhanced</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.aiInsights.rationale && (
              <p className="text-xs sm:text-sm text-stone-700 leading-relaxed bg-gradient-to-br from-orange-50 to-amber-50 p-4 rounded-xl border border-orange-200">
                {data.aiInsights.rationale}
              </p>
            )}

            {Array.isArray(data.aiInsights.configurationNotes) && data.aiInsights.configurationNotes.length > 0 && (
              <div className="space-y-2">
                <span className="text-[10px] font-mono uppercase text-stone-400 font-semibold">Configuration Notes</span>
                <ul className="space-y-1.5">
                  {data.aiInsights.configurationNotes.map((note, idx) => (
                    <li key={idx} className="text-xs text-stone-600 font-mono flex items-start gap-2 bg-stone-50 p-2.5 rounded-xl border border-stone-200">
                      <span className="text-brand-primary shrink-0 mt-0.5">▸</span>
                      <span>{note}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {data.aiInsights.mttrNote && (
              <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200">
                <span className="text-[10px] font-mono uppercase text-brand-teal font-semibold block mb-1">Estimated MTTR Impact</span>
                <p className="text-xs text-stone-700 leading-relaxed">{data.aiInsights.mttrNote}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* SUGGESTED CODE PATCH DIFF VIEWER */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <FileCode className="w-4 h-4 text-brand-primary" />
              <span>Suggested Code Patch</span>
              {data?.suggestedPatch?.patchSource === 'gemini' && (
                <span className="text-[10px] font-mono uppercase bg-teal-50 border border-teal-200 text-brand-teal px-2 py-0.5 rounded-md font-semibold">
                  Gemini Generated
                </span>
              )}
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              Target File: <span className="font-mono text-stone-700">{data?.suggestedPatch?.targetFile}</span>
            </p>
          </div>

          <span className="text-[11px] font-mono text-stone-400">
            Human-in-the-Loop Enforced
          </span>
        </div>

        <CodeDiffViewer
          targetFile={data?.suggestedPatch?.targetFile}
          beforeCode={data?.suggestedPatch?.beforeCode}
          afterCode={data?.suggestedPatch?.afterCode}
          language={data?.suggestedPatch?.language}
          patchTitle={data?.suggestedPatch?.patchTitle}
          unifiedPatch={data?.suggestedPatch?.unifiedPatch}
        />
      </div>

      {/* DEVELOPER REVIEW STATUS & SIGN-OFF ACTIONS */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Developer Review Sign-Off</CardTitle>
              <CardDescription>
                Formal human verification record for auditing compliance
              </CardDescription>
            </div>
            <span className={`text-xs font-mono px-2.5 py-1 rounded-full border ${
              isApproved
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : isRejected
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-amber-50 text-amber-700 border-amber-200'
            }`}>
              {data?.reviewStatus}
            </span>
          </div>
        </CardHeader>
        <CardContent>
          {data?.reviewDetails ? (
            <div className="p-4 bg-stone-50 rounded-xl border border-stone-200 space-y-2 font-mono text-xs">
              <div className="flex justify-between text-stone-500">
                <span>Reviewer: <strong className="text-stone-900">{data.reviewDetails.reviewer}</strong></span>
                <span>Timestamp: <span className="text-stone-400">{new Date(data.reviewDetails.reviewedAt).toLocaleString()}</span></span>
              </div>
              {data.reviewDetails.notes && (
                <div className="pt-2 border-t border-stone-200 text-stone-700">
                  <span className="text-stone-400 block text-[10px]">Reviewer Notes:</span>
                  <p>{data.reviewDetails.notes}</p>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-4 text-xs text-stone-500 space-y-3">
              <p>No formal sign-off recorded yet for this suggested patch.</p>
              <Button
                variant="primary"
                size="sm"
                icon={UserCheck}
                onClick={() => setShowReviewModal(true)}
              >
                Perform Developer Review
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <ReviewActionModal
        isOpen={showReviewModal}
        onClose={() => setShowReviewModal(false)}
        onSubmit={handleReviewSubmit}
        initialDecision={reviewDecision}
      />
    </div>
  );
}
