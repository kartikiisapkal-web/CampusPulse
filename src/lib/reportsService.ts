import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase.ts';
import {
  ANALYSIS_STATUSES,
  CAMPUS_DEPARTMENTS,
  FIELD_LIMITS,
  ISSUE_CATEGORIES,
  REPORT_STATUSES,
  SEVERITY_LEVELS,
  type AdminReportUpdateInput,
  type AnalysisProvider,
  type AnalysisSource,
  type AnalysisStatus,
  type CampusDepartment,
  type CampusIntelligenceResponse,
  type CampusReport,
  type ExistingReportBrief,
  type IssueCategory,
  type PriorityLevel,
  type ReportAnalysisResponse,
  type ReportStatus,
  type ReportSubmissionInput,
  type SeverityLevel,
  type StatusHistoryEntry,
} from '../types/index.ts';
import {
  buildProposedSolutionAndActions,
  mapCategoryToDepartment,
} from './fallbackAnalyzer.ts';

function toDate(val: unknown): Date {
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  if (typeof val === 'string' || typeof val === 'number') {
    const parsed = new Date(val);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

function clamp(text: unknown, maxLen: number): string {
  const cleaned = typeof text === 'string' ? text.trim() : '';
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen) : cleaned;
}

function normalizeCategory(val: unknown): IssueCategory {
  if (typeof val === 'string' && (ISSUE_CATEGORIES as readonly string[]).includes(val)) {
    return val as IssueCategory;
  }
  return 'Other Infrastructure';
}

function normalizeLevel(val: unknown, fallback: SeverityLevel = 'Medium'): SeverityLevel {
  if (typeof val === 'string' && (SEVERITY_LEVELS as readonly string[]).includes(val)) {
    return val as SeverityLevel;
  }
  return fallback;
}

function normalizeAnalysisSource(val: unknown): AnalysisSource {
  return val === 'gemini' ? 'gemini' : 'rule-fallback';
}

const LEGACY_DEPARTMENT_MAP: Record<string, CampusDepartment> = {
  'IT & Network Services': 'IT',
  'Facilities & Maintenance': 'Maintenance',
  'Electrical Engineering Unit': 'Electrical',
  'Plumbing & Water Works': 'Plumbing',
  'Housekeeping & Sanitation': 'Housekeeping',
  'Lab Operations': 'Lab Technical',
  'Canteen & Hospitality Committee': 'Canteen',
  'Campus Administration': 'Other',
};

function normalizeDepartment(val: unknown): CampusDepartment {
  if (typeof val === 'string') {
    if ((CAMPUS_DEPARTMENTS as readonly string[]).includes(val)) {
      return val as CampusDepartment;
    }
    if (val in LEGACY_DEPARTMENT_MAP) {
      return LEGACY_DEPARTMENT_MAP[val];
    }
  }
  return 'Unassigned';
}

function normalizeStatus(val: unknown): ReportStatus {
  if (val === 'Pending') {
    return 'Submitted';
  }
  if (typeof val === 'string' && (REPORT_STATUSES as readonly string[]).includes(val)) {
    return val as ReportStatus;
  }
  return 'Submitted';
}

function normalizeAnalysisProvider(val: unknown, source: 'gemini' | 'rule-fallback'): AnalysisProvider {
  if (val === 'Gemini AI' || val === 'Pending') {
    return val;
  }
  if (val === 'Rule-Based Analysis' || val === 'RULE-BASED FALLBACK') {
    return 'Rule-Based Analysis';
  }
  return source === 'gemini' ? 'Gemini AI' : 'Rule-Based Analysis';
}

function normalizeAnalysisStatus(val: unknown, source: 'gemini' | 'rule-fallback'): AnalysisStatus {
  if (typeof val === 'string' && (ANALYSIS_STATUSES as readonly string[]).includes(val)) {
    return val as AnalysisStatus;
  }
  return source === 'gemini' ? 'Gemini Completed' : 'Fallback Completed';
}

function normalizeStatusHistory(
  raw: unknown,
  fallbackCreatedAt: Date,
  fallbackUpdatedAt: Date,
  fallbackStatus: ReportStatus,
  fallbackDept: CampusDepartment,
  fallbackReporter: string,
  fallbackResolutionNote: string,
): StatusHistoryEntry[] {
  if (Array.isArray(raw) && raw.length > 0) {
    const parsed = raw
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => ({
        status: normalizeStatus(item.status),
        department: normalizeDepartment(item.department),
        note: clamp(String(item.note || ''), FIELD_LIMITS.HISTORY_NOTE_MAX),
        updatedBy: clamp(String(item.updatedBy || 'Campus System'), FIELD_LIMITS.NAME_MAX) || 'Campus System',
        timestamp:
          typeof item.timestamp === 'string' && item.timestamp.length >= 10
            ? item.timestamp.slice(0, 40)
            : fallbackCreatedAt.toISOString(),
      }))
      .slice(-FIELD_LIMITS.STATUS_HISTORY_MAX);

    if (parsed.length > 0) {
      return parsed;
    }
  }

  const entries: StatusHistoryEntry[] = [
    {
      status: 'Submitted',
      department: 'Unassigned',
      note: 'Report submitted and queued for campus review.',
      updatedBy: clamp(fallbackReporter || 'Student', FIELD_LIMITS.NAME_MAX) || 'Student',
      timestamp: fallbackCreatedAt.toISOString(),
    },
  ];

  if (fallbackStatus !== 'Submitted' || fallbackDept !== 'Unassigned' || fallbackResolutionNote) {
    entries.push({
      status: fallbackStatus,
      department: fallbackDept,
      note: clamp(
        fallbackResolutionNote || `Status updated to ${fallbackStatus}.`,
        FIELD_LIMITS.HISTORY_NOTE_MAX,
      ),
      updatedBy: 'Campus Administration',
      timestamp: fallbackUpdatedAt.toISOString(),
    });
  }

  return entries;
}

function mapDocToReport(id: string, data: Record<string, unknown>): CampusReport {
  const createdAt = toDate(data.createdAt);
  const updatedAt = toDate(data.updatedAt);
  const analyzedAt = data.analyzedAt ? toDate(data.analyzedAt) : createdAt;
  const status = normalizeStatus(data.status);
  const assignedDepartment = normalizeDepartment(data.assignedDepartment);
  const reporterName = String(data.reporterName || 'Campus Member');
  const resolutionNote = String(data.resolutionNote || '');
  const analysisSource = data.analysisSource === 'gemini' ? 'gemini' : 'rule-fallback';
  const priorityReasons = Array.isArray(data.priorityReasons)
    ? data.priorityReasons.map(String)
    : [];
  const priorityReason =
    typeof data.priorityReason === 'string' && data.priorityReason.trim()
      ? data.priorityReason
      : priorityReasons.join('; ');

  const category = normalizeCategory(data.category);
  const title = String(data.title || '');
  const description = String(data.description || '');
  const location = String(data.location || '');
  const aiCategory = normalizeCategory(data.aiCategory || data.category);
  const aiUrgency = (data.aiUrgency || data.urgency || 'Medium') as CampusReport['aiUrgency'];
  const fallbackSolutionPlan = buildProposedSolutionAndActions({
    category: aiCategory,
    location: location || 'the reported campus area',
    title,
    description,
  });
  const rawSuggestedDept = normalizeDepartment(data.suggestedDepartment);
  const suggestedDepartment: CampusDepartment =
    rawSuggestedDept !== 'Unassigned'
      ? rawSuggestedDept
      : fallbackSolutionPlan.suggestedDepartment || mapCategoryToDepartment(aiCategory);
  const storedSolution = typeof data.proposedSolution === 'string' ? data.proposedSolution.trim() : '';
  const proposedSolution = storedSolution || fallbackSolutionPlan.proposedSolution;
  const storedNextAction =
    typeof data.expectedNextAction === 'string' ? data.expectedNextAction.trim() : '';
  const expectedNextAction = storedNextAction || fallbackSolutionPlan.expectedNextAction;
  const storedUrgencyReason =
    typeof data.urgencyReason === 'string' ? data.urgencyReason.trim() : '';
  const urgencyReason =
    storedUrgencyReason ||
    String(data.aiReasoning || `${aiUrgency} urgency assessed for this ${aiCategory.toLowerCase()} issue.`);
  const rawAffected = Number(data.affectedPeople);
  const affectedPeople =
    Number.isFinite(rawAffected) && rawAffected >= 0 ? Math.round(rawAffected) : 0;

  return {
    reportId: String(data.reportId || id),
    userId: String(data.userId || ''),
    reporterName,
    title,
    description,
    category,
    location,
    severity: (data.severity as CampusReport['severity']) || 'Medium',
    affectedPeople,
    aiCategory: String(data.aiCategory || category),
    aiSummary: String(data.aiSummary || data.summary || ''),
    aiMainProblem: String(data.aiMainProblem || ''),
    aiUrgency,
    urgencyReason,
    aiReasoning: String(data.aiReasoning || ''),
    suggestedDepartment,
    proposedSolution,
    expectedNextAction,
    suggestedActions: Array.isArray(data.suggestedActions)
      ? data.suggestedActions.map(String)
      : [],
    keywords: Array.isArray(data.keywords) ? data.keywords.map(String) : [],
    possibleDuplicate: Boolean(data.possibleDuplicate),
    duplicateReason: String(data.duplicateReason || ''),
    analysisSource,
    analysisProvider: normalizeAnalysisProvider(data.analysisProvider, analysisSource),
    analysisStatus: normalizeAnalysisStatus(data.analysisStatus, analysisSource),
    priority: (data.priority as CampusReport['priority']) || 'Medium',
    priorityScore: Number(data.priorityScore || 0),
    priorityReason,
    priorityReasons,
    analyzedAt,
    status,
    assignedDepartment,
    adminFeedback: String(data.adminFeedback || ''),
    resolutionNote,
    statusHistory: normalizeStatusHistory(
      data.statusHistory,
      createdAt,
      updatedAt,
      status,
      assignedDepartment,
      reporterName,
      resolutionNote,
    ),
    createdAt,
    updatedAt,
  };
}

function generateReportId(): string {
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `rep_${Date.now()}_${randomPart}`;
}

export function buildHistoryEntryNote(update: AdminReportUpdateInput): string {
  if (update.historyNote && update.historyNote.trim()) {
    return clamp(update.historyNote, FIELD_LIMITS.HISTORY_NOTE_MAX);
  }
  const parts: string[] = [`Status: ${update.status}`];
  if (update.assignedDepartment !== 'Unassigned') {
    parts.push(`Department: ${update.assignedDepartment}`);
  }
  if (update.status === 'Resolved' && update.resolutionNote.trim()) {
    parts.push(`Resolution: ${update.resolutionNote.trim()}`);
  } else if (update.status === 'Rejected' && update.adminFeedback.trim()) {
    parts.push(`Rejection note: ${update.adminFeedback.trim()}`);
  } else if (update.adminFeedback.trim()) {
    parts.push(`Feedback: ${update.adminFeedback.trim()}`);
  } else if (update.resolutionNote.trim()) {
    parts.push(`Note: ${update.resolutionNote.trim()}`);
  }
  return clamp(parts.join(' · '), FIELD_LIMITS.HISTORY_NOTE_MAX);
}

export async function requestServerReportAnalysis(
  input: ReportSubmissionInput,
  existingReports: ExistingReportBrief[],
): Promise<ReportAnalysisResponse> {
  const res = await fetch('/api/analyze-report', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...input,
      existingReports: existingReports.slice(0, 30),
    }),
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || `Analysis request failed (${res.status})`);
  }

  return (await res.json()) as ReportAnalysisResponse;
}

export async function requestServerCampusIntelligence(
  reports: CampusReport[],
): Promise<CampusIntelligenceResponse> {
  const payload = reports.slice(0, 80).map((r) => ({
    reportId: r.reportId,
    title: r.title,
    category: r.category,
    location: r.location,
    priority: r.priority,
    status: r.status,
    affectedPeople: r.affectedPeople,
    possibleDuplicate: r.possibleDuplicate,
    createdAtIso: r.createdAt.toISOString(),
  }));

  const res = await fetch('/api/campus-intelligence', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reports: payload }),
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || `Intelligence request failed (${res.status})`);
  }

  return (await res.json()) as CampusIntelligenceResponse;
}

export async function createCampusReport(params: {
  userId: string;
  reporterName: string;
  input: ReportSubmissionInput;
  analysis: ReportAnalysisResponse;
}): Promise<CampusReport> {
  const activeUser = auth.currentUser;
  if (!activeUser) {
    throw new Error('Your Firebase Authentication session expired. Please sign in again.');
  }

  let tokenResult = await activeUser.getIdTokenResult();
  if (tokenResult.claims.email_verified !== true) {
    await activeUser.getIdToken(true);
    tokenResult = await activeUser.getIdTokenResult();
  }
  if (tokenResult.claims.email_verified !== true) {
    throw new Error(
      'Your Firebase Authentication token does not have a verified email claim yet. Please verify your email or sign in again with Google.',
    );
  }

  const ownerUid = activeUser.uid;
  const reportId = generateReportId();
  const reportRef = doc(db, 'reports', reportId);
  const now = new Date();
  const reporterName = clamp(params.reporterName || activeUser.displayName || 'Student', FIELD_LIMITS.NAME_MAX) || 'Student';

  const title = clamp(params.input.title, FIELD_LIMITS.TITLE_MAX);
  const description = clamp(params.input.description, FIELD_LIMITS.DESCRIPTION_MAX);
  const location = clamp(params.input.location, FIELD_LIMITS.LOCATION_MAX);
  const category = normalizeCategory(params.input.category);
  const severity = normalizeLevel(params.input.severity, 'Medium');
  const rawAffected = Number(params.input.affectedPeople);
  const affectedPeople = Number.isFinite(rawAffected)
    ? Math.max(FIELD_LIMITS.AFFECTED_MIN, Math.min(FIELD_LIMITS.AFFECTED_MAX, Math.round(rawAffected)))
    : FIELD_LIMITS.AFFECTED_MIN;

  if (title.length < FIELD_LIMITS.TITLE_MIN) {
    throw new Error(`Issue title must be at least ${FIELD_LIMITS.TITLE_MIN} characters.`);
  }
  if (description.length < FIELD_LIMITS.DESCRIPTION_MIN) {
    throw new Error(`Description must be at least ${FIELD_LIMITS.DESCRIPTION_MIN} characters.`);
  }
  if (location.length < FIELD_LIMITS.LOCATION_MIN) {
    throw new Error(`Campus location must be at least ${FIELD_LIMITS.LOCATION_MIN} characters.`);
  }

  const sanitizedActions = (Array.isArray(params.analysis.suggestedActions) ? params.analysis.suggestedActions : [])
    .map((a) => clamp(a, FIELD_LIMITS.ARRAY_ITEM_MAX))
    .filter(Boolean)
    .slice(0, FIELD_LIMITS.ARRAY_MAX_ITEMS);

  const sanitizedKeywords = (Array.isArray(params.analysis.keywords) ? params.analysis.keywords : [])
    .map((k) => clamp(k, 60))
    .filter(Boolean)
    .slice(0, FIELD_LIMITS.ARRAY_MAX_ITEMS);

  const sanitizedReasons = (Array.isArray(params.analysis.priorityReasons) ? params.analysis.priorityReasons : [])
    .map((r) => clamp(r, FIELD_LIMITS.ARRAY_ITEM_MAX))
    .filter(Boolean)
    .slice(0, FIELD_LIMITS.ARRAY_MAX_ITEMS);

  const summary = clamp(params.analysis.summary, FIELD_LIMITS.AI_SUMMARY_MAX);
  const priorityReason = clamp(
    params.analysis.priorityReason || sanitizedReasons.join('; '),
    FIELD_LIMITS.PRIORITY_REASON_MAX,
  );
  const analysisSource = normalizeAnalysisSource(params.analysis.analysisSource);
  const analysisProvider = normalizeAnalysisProvider(
    params.analysis.analysisProvider,
    analysisSource,
  );
  const analysisStatus = normalizeAnalysisStatus(
    params.analysis.analysisStatus,
    analysisSource,
  );
  const urgency = normalizeLevel(params.analysis.urgency, severity);
  const priority: PriorityLevel = normalizeLevel(params.analysis.priority, urgency);
  const rawScore = Number(params.analysis.priorityScore);
  const priorityScore = Number.isFinite(rawScore)
    ? Math.max(0, Math.min(100, Math.round(rawScore)))
    : 40;

  const detectedCategory = normalizeCategory(params.analysis.category || category);
  const fallbackPlan = buildProposedSolutionAndActions({
    category: detectedCategory,
    location,
    title,
    description,
  });
  const rawSuggestedDept = normalizeDepartment(params.analysis.suggestedDepartment);
  const suggestedDepartment: CampusDepartment =
    rawSuggestedDept !== 'Unassigned'
      ? rawSuggestedDept
      : fallbackPlan.suggestedDepartment || mapCategoryToDepartment(detectedCategory);
  const proposedSolution = clamp(
    params.analysis.proposedSolution || fallbackPlan.proposedSolution,
    FIELD_LIMITS.PROPOSED_SOLUTION_MAX,
  );
  const expectedNextAction = clamp(
    params.analysis.expectedNextAction || fallbackPlan.expectedNextAction,
    FIELD_LIMITS.EXPECTED_NEXT_ACTION_MAX,
  );
  const urgencyReason = clamp(
    params.analysis.urgencyReason ||
      params.analysis.reasoning ||
      `${urgency} urgency assessed based on submitted report details.`,
    FIELD_LIMITS.URGENCY_REASON_MAX,
  );

  const initialHistory: StatusHistoryEntry[] = [
    {
      status: 'Submitted',
      department: 'Unassigned',
      note: 'Report submitted by student and queued for campus review.',
      updatedBy: reporterName,
      timestamp: now.toISOString(),
    },
  ];

  const payload = {
    reportId,
    userId: ownerUid,
    reporterName,
    title,
    description,
    category,
    location,
    severity,
    affectedPeople,
    aiCategory: clamp(params.analysis.category || category, FIELD_LIMITS.AI_CATEGORY_MAX),
    aiSummary: summary,
    summary,
    aiMainProblem: clamp(params.analysis.mainProblem || title, FIELD_LIMITS.AI_MAIN_PROBLEM_MAX),
    aiUrgency: urgency,
    urgency,
    urgencyReason,
    aiReasoning: clamp(params.analysis.reasoning, FIELD_LIMITS.AI_REASONING_MAX),
    suggestedDepartment,
    proposedSolution,
    expectedNextAction,
    suggestedActions: sanitizedActions,
    keywords: sanitizedKeywords,
    possibleDuplicate: Boolean(params.analysis.possibleDuplicate),
    duplicateReason: clamp(params.analysis.duplicateReason, FIELD_LIMITS.DUPLICATE_REASON_MAX),
    analysisSource,
    analysisProvider,
    analysisStatus,
    priority,
    priorityScore,
    priorityReason,
    priorityReasons: sanitizedReasons,
    analyzedAt: serverTimestamp(),
    status: 'Submitted' as const,
    assignedDepartment: 'Unassigned' as const,
    adminFeedback: '',
    resolutionNote: '',
    statusHistory: initialHistory,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(reportRef, payload);
  } catch (error) {
    console.error('[CampusPulse createCampusReport] Payload diagnostics:', {
      reportId,
      ownerUid,
      paramUserIdMatchesAuth: params.userId === ownerUid,
      emailVerified: activeUser.emailVerified,
      tokenEmailVerified: tokenResult.claims.email_verified,
      signInProvider: tokenResult.signInProvider,
      keyCount: Object.keys(payload).length,
      titleLen: payload.title.length,
      descriptionLen: payload.description.length,
      locationLen: payload.location.length,
      category: payload.category,
      severity: payload.severity,
      affectedPeople: payload.affectedPeople,
      priority: payload.priority,
      priorityScore: payload.priorityScore,
      analysisSource: payload.analysisSource,
      analysisProvider: payload.analysisProvider,
      analysisStatus: payload.analysisStatus,
      suggestedDepartment: payload.suggestedDepartment,
      proposedSolutionLen: payload.proposedSolution.length,
      expectedNextActionLen: payload.expectedNextAction.length,
      urgencyReasonLen: payload.urgencyReason.length,
      status: payload.status,
      assignedDepartment: payload.assignedDepartment,
      statusHistoryLen: payload.statusHistory.length,
    });
    handleFirestoreError(error, OperationType.CREATE, `reports/${reportId}`);
  }

  return {
    reportId: payload.reportId,
    userId: payload.userId,
    reporterName: payload.reporterName,
    title: payload.title,
    description: payload.description,
    category: payload.category,
    location: payload.location,
    severity: payload.severity,
    affectedPeople: payload.affectedPeople,
    aiCategory: payload.aiCategory,
    aiSummary: payload.aiSummary,
    aiMainProblem: payload.aiMainProblem,
    aiUrgency: payload.aiUrgency,
    urgencyReason: payload.urgencyReason,
    aiReasoning: payload.aiReasoning,
    suggestedDepartment: payload.suggestedDepartment,
    proposedSolution: payload.proposedSolution,
    expectedNextAction: payload.expectedNextAction,
    suggestedActions: payload.suggestedActions,
    keywords: payload.keywords,
    possibleDuplicate: payload.possibleDuplicate,
    duplicateReason: payload.duplicateReason,
    analysisSource: payload.analysisSource,
    analysisProvider: payload.analysisProvider,
    analysisStatus: payload.analysisStatus,
    priority: payload.priority,
    priorityScore: payload.priorityScore,
    priorityReason: payload.priorityReason,
    priorityReasons: payload.priorityReasons,
    analyzedAt: now,
    status: payload.status,
    assignedDepartment: payload.assignedDepartment,
    adminFeedback: payload.adminFeedback,
    resolutionNote: payload.resolutionNote,
    statusHistory: payload.statusHistory,
    createdAt: now,
    updatedAt: now,
  };
}

export function subscribeStudentReports(
  userId: string,
  onData: (reports: CampusReport[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'reports'),
    where('userId', '==', userId),
    limit(100),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => mapDocToReport(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'reports');
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeAllCampusReports(
  onData: (reports: CampusReport[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'reports'),
    orderBy('createdAt', 'desc'),
    limit(200),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        mapDocToReport(d.id, d.data() as Record<string, unknown>),
      );
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'reports');
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function getStudentExistingReportBriefs(userId: string): Promise<ExistingReportBrief[]> {
  try {
    const q = query(collection(db, 'reports'), where('userId', '==', userId), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        reportId: d.id,
        title: String(data.title || ''),
        category: String(data.category || ''),
        location: String(data.location || ''),
        status: normalizeStatus(data.status),
      };
    });
  } catch (error) {
    console.warn('Could not load existing report briefs for duplicate check:', error);
    return [];
  }
}

export async function getCampusReportById(reportId: string): Promise<CampusReport | null> {
  const path = `reports/${reportId}`;
  try {
    const snap = await getDoc(doc(db, 'reports', reportId));
    if (!snap.exists()) return null;
    return mapDocToReport(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateReportAdminStatus(
  reportId: string,
  update: AdminReportUpdateInput,
  context: {
    updatedBy: string;
    existingHistory: StatusHistoryEntry[];
  },
): Promise<void> {
  const path = `reports/${reportId}`;
  const actor = clamp(context.updatedBy || 'Campus Administrator', FIELD_LIMITS.NAME_MAX) || 'Campus Administrator';
  const assignedDepartment = normalizeDepartment(update.assignedDepartment);

  const nextEntry: StatusHistoryEntry = {
    status: update.status,
    department: assignedDepartment,
    note: buildHistoryEntryNote({ ...update, assignedDepartment }),
    updatedBy: actor,
    timestamp: new Date().toISOString(),
  };

  const sanitizedExisting = context.existingHistory
    .map((entry) => ({
      status: normalizeStatus(entry.status),
      department: normalizeDepartment(entry.department),
      note: clamp(entry.note || '', FIELD_LIMITS.HISTORY_NOTE_MAX),
      updatedBy: clamp(entry.updatedBy || 'Campus System', FIELD_LIMITS.NAME_MAX) || 'Campus System',
      timestamp:
        typeof entry.timestamp === 'string' && entry.timestamp.length >= 10
          ? entry.timestamp.slice(0, 40)
          : new Date().toISOString(),
    }))
    .slice(-(FIELD_LIMITS.STATUS_HISTORY_MAX - 1));

  const statusHistory = [...sanitizedExisting, nextEntry];

  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status: update.status,
      assignedDepartment,
      adminFeedback: clamp(update.adminFeedback, FIELD_LIMITS.ADMIN_FEEDBACK_MAX),
      resolutionNote: clamp(update.resolutionNote, FIELD_LIMITS.RESOLUTION_NOTE_MAX),
      statusHistory,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
