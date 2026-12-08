import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext.tsx';
import { buildClientRuleBasedFallback } from '../lib/fallbackAnalyzer.ts';
import {
  buildHistoryEntryNote,
  createCampusReport,
  getCampusReportById,
  getStudentExistingReportBriefs,
  requestServerReportAnalysis,
  subscribeAllCampusReports,
  subscribeStudentReports,
  updateReportAdminStatus,
} from '../lib/reportsService.ts';
import { SAMPLE_DEMO_REPORTS } from '../lib/sampleData.ts';
import {
  FIELD_LIMITS,
  type AdminReportUpdateInput,
  type CampusReport,
  type ReportAnalysisResponse,
  type ReportSubmissionInput,
  type StatusHistoryEntry,
} from '../types/index.ts';

interface ReportsContextValue {
  reports: CampusReport[];
  loading: boolean;
  error: string | null;
  isSampleDataset: boolean;
  submitReport: (input: ReportSubmissionInput) => Promise<{
    report: CampusReport;
    analysis: ReportAnalysisResponse;
  }>;
  updateReportStatus: (
    reportId: string,
    update: AdminReportUpdateInput,
  ) => Promise<void>;
  getReportByIdLocal: (reportId: string) => CampusReport | undefined;
}

const ReportsContext = createContext<ReportsContextValue | null>(null);

export function ReportsProvider({ children }: { children: React.ReactNode }) {
  const {
    firebaseUser,
    profile,
    authLoading,
    emailVerified,
    demoMode,
    demoRole,
    ensureUserProfileSynced,
  } = useAuth();
  const [liveReports, setLiveReports] = useState<CampusReport[]>([]);
  const [sampleReports, setSampleReports] = useState<CampusReport[]>(() => [...SAMPLE_DEMO_REPORTS]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const uid = firebaseUser?.uid ?? null;
  const role = profile?.role ?? null;

  useEffect(() => {
    if (demoMode) {
      setLoading(false);
      setError(null);
      return;
    }

    if (authLoading) {
      setLoading(true);
      return;
    }

    if (!uid || !role || !emailVerified) {
      setLiveReports([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    const handleData = (items: CampusReport[]) => {
      setLiveReports(items);
      setLoading(false);
      setError(null);
    };

    const handleError = (err: Error) => {
      setLoading(false);
      setError(err.message);
    };

    const unsubscribe =
      role === 'admin'
        ? subscribeAllCampusReports(handleData, handleError)
        : subscribeStudentReports(uid, handleData, handleError);

    return () => {
      unsubscribe();
    };
  }, [authLoading, demoMode, uid, role, emailVerified]);

  const activeReports = demoMode
    ? demoRole === 'admin'
      ? sampleReports
      : sampleReports.filter((r) => r.userId === 'sample-student-demo')
    : liveReports;

  const submitReport = useCallback(
    async (input: ReportSubmissionInput) => {
      const existingBriefs = demoMode
        ? sampleReports.slice(0, 30).map((r) => ({
            reportId: r.reportId,
            title: r.title,
            category: r.category,
            location: r.location,
            status: r.status,
          }))
        : uid
          ? await getStudentExistingReportBriefs(uid)
          : [];

      // Never block report submission if Gemini or the analysis API is unavailable
      let analysis: ReportAnalysisResponse;
      try {
        analysis = await requestServerReportAnalysis(input, existingBriefs);
      } catch (analysisErr) {
        const msg =
          analysisErr instanceof Error
            ? analysisErr.message
            : 'Analysis service was temporarily unreachable.';
        analysis = buildClientRuleBasedFallback(
          input,
          existingBriefs,
          `Analysis endpoint unavailable (${msg}). Rule-Based Analysis ran automatically so your report was saved without delay.`,
        );
      }

      if (demoMode) {
        const now = new Date();
        const reporterName = profile?.name || 'Demo Student';
        const demoReport: CampusReport = {
          reportId: `sample_rep_${Date.now()}`,
          userId: 'sample-student-demo',
          reporterName,
          title: input.title.trim(),
          description: input.description.trim(),
          category: input.category,
          location: input.location.trim(),
          severity: input.severity,
          affectedPeople: input.affectedPeople,
          aiCategory: analysis.category,
          aiSummary: analysis.summary,
          aiMainProblem: analysis.mainProblem,
          aiUrgency: analysis.urgency,
          urgencyReason: analysis.urgencyReason,
          aiReasoning: analysis.reasoning,
          suggestedDepartment: analysis.suggestedDepartment,
          proposedSolution: analysis.proposedSolution,
          expectedNextAction: analysis.expectedNextAction,
          suggestedActions: analysis.suggestedActions,
          keywords: analysis.keywords || [],
          possibleDuplicate: analysis.possibleDuplicate,
          duplicateReason: analysis.duplicateReason,
          analysisSource: analysis.analysisSource,
          analysisProvider: analysis.analysisProvider,
          analysisStatus: analysis.analysisStatus,
          priority: analysis.priority,
          priorityScore: analysis.priorityScore,
          priorityReason: analysis.priorityReason,
          priorityReasons: analysis.priorityReasons,
          analyzedAt: now,
          status: 'Submitted',
          assignedDepartment: 'Unassigned',
          adminFeedback: '',
          resolutionNote: '',
          statusHistory: [
            {
              status: 'Submitted',
              department: 'Unassigned',
              note: 'Report submitted by student and queued for campus review.',
              updatedBy: reporterName,
              timestamp: now.toISOString(),
            },
          ],
          createdAt: now,
          updatedAt: now,
          isSample: true,
        };
        setSampleReports((prev) => [demoReport, ...prev]);
        return { report: demoReport, analysis };
      }

      if (!firebaseUser || !uid || !profile) {
        throw new Error('You must be signed in to submit a campus report.');
      }

      if (!firebaseUser.emailVerified) {
        throw new Error(
          'Please verify your email address (or sign in with Google) before submitting reports to Firestore.',
        );
      }

      // Guarantee the user's Firestore profile doc (/users/{uid}) is initialized before writing.
      let activeProfile = profile;
      try {
        const synced = await ensureUserProfileSynced();
        if (synced) {
          activeProfile = synced;
        }
      } catch (profileSyncErr) {
        console.warn('Could not re-verify /users/{uid} profile before report submission:', profileSyncErr);
      }

      const saved = await createCampusReport({
        userId: firebaseUser.uid,
        reporterName: activeProfile.name,
        input,
        analysis,
      });

      return { report: saved, analysis };
    },
    [demoMode, ensureUserProfileSynced, firebaseUser, profile, sampleReports, uid],
  );

  const updateReportStatus = useCallback(
    async (reportId: string, update: AdminReportUpdateInput) => {
      const actorName = profile?.name || 'Campus Administrator';

      if (demoMode) {
        const now = new Date();
        const nextEntry: StatusHistoryEntry = {
          status: update.status,
          department: update.assignedDepartment,
          note: buildHistoryEntryNote(update),
          updatedBy: actorName,
          timestamp: now.toISOString(),
        };

        setSampleReports((prev) =>
          prev.map((r) =>
            r.reportId === reportId
              ? {
                  ...r,
                  status: update.status,
                  assignedDepartment: update.assignedDepartment,
                  adminFeedback: update.adminFeedback.trim(),
                  resolutionNote: update.resolutionNote.trim(),
                  statusHistory: [...r.statusHistory, nextEntry].slice(
                    -FIELD_LIMITS.STATUS_HISTORY_MAX,
                  ),
                  updatedAt: now,
                }
              : r,
          ),
        );
        return;
      }

      if (profile?.role !== 'admin') {
        throw new Error('Only verified administrators can update report status.');
      }

      const existing =
        liveReports.find((r) => r.reportId === reportId) ||
        (await getCampusReportById(reportId));

      const existingHistory = existing?.statusHistory ?? [];

      await updateReportAdminStatus(reportId, update, {
        updatedBy: actorName,
        existingHistory,
      });
    },
    [demoMode, liveReports, profile?.name, profile?.role],
  );

  const getReportByIdLocal = useCallback(
    (reportId: string) => {
      const pool = demoMode ? sampleReports : liveReports;
      return pool.find((r) => r.reportId === reportId);
    },
    [demoMode, liveReports, sampleReports],
  );

  return (
    <ReportsContext.Provider
      value={{
        reports: activeReports,
        loading,
        error,
        isSampleDataset: demoMode,
        submitReport,
        updateReportStatus,
        getReportByIdLocal,
      }}
    >
      {children}
    </ReportsContext.Provider>
  );
}

export function useReports(): ReportsContextValue {
  const ctx = useContext(ReportsContext);
  if (!ctx) {
    throw new Error('useReports must be used within ReportsProvider');
  }
  return ctx;
}
