export type UserRole = 'student' | 'admin';

export const ISSUE_CATEGORIES = [
  'Wi-Fi & Internet',
  'Classroom Maintenance',
  'Lab Equipment',
  'Water Supply',
  'Electricity',
  'Canteen Overcrowding',
  'Cleanliness & Sanitation',
  'Other Infrastructure',
] as const;

export type IssueCategory = (typeof ISSUE_CATEGORIES)[number];

export const CAMPUS_DEPARTMENTS = [
  'Unassigned',
  'IT',
  'Electrical',
  'Plumbing',
  'Maintenance',
  'Lab Technical',
  'Housekeeping',
  'Canteen',
  'Other',
] as const;

export type CampusDepartment = (typeof CAMPUS_DEPARTMENTS)[number];

export const SEVERITY_LEVELS = ['Low', 'Medium', 'High', 'Critical'] as const;
export type SeverityLevel = (typeof SEVERITY_LEVELS)[number];

export const PRIORITY_LEVELS = ['Low', 'Medium', 'High', 'Critical'] as const;
export type PriorityLevel = (typeof PRIORITY_LEVELS)[number];

export const REPORT_STATUSES = [
  'Submitted',
  'Under Review',
  'Assigned',
  'In Progress',
  'Resolved',
  'Rejected',
] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export type AnalysisSource = 'gemini' | 'rule-fallback';

export type AnalysisProvider =
  | 'Gemini AI'
  | 'Rule-Based Analysis'
  | 'RULE-BASED FALLBACK'
  | 'Pending';

export const ANALYSIS_STATUSES = [
  'Pending',
  'Processing',
  'Gemini Completed',
  'Fallback Completed',
  'Failed',
] as const;

export type AnalysisStatus = (typeof ANALYSIS_STATUSES)[number];

export type FallbackReasonCode =
  | 'HIGH_DEMAND_503'
  | 'RATE_LIMIT_429'
  | 'AUTH_ERROR'
  | 'NOT_CONFIGURED'
  | 'UPSTREAM_ERROR';

export interface StatusHistoryEntry {
  status: ReportStatus;
  department: CampusDepartment;
  note: string;
  updatedBy: string;
  timestamp: string;
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  department?: string;
  createdAt: Date | null;
}

export interface CampusReport {
  reportId: string;
  userId: string;
  reporterName: string;
  title: string;
  description: string;
  category: IssueCategory;
  location: string;
  severity: SeverityLevel;
  /** 0 indicates the reporter did not specify a number of affected students. */
  affectedPeople: number;
  aiCategory: string;
  aiSummary: string;
  aiMainProblem: string;
  aiUrgency: SeverityLevel;
  urgencyReason: string;
  aiReasoning: string;
  suggestedDepartment: CampusDepartment;
  proposedSolution: string;
  expectedNextAction: string;
  suggestedActions: string[];
  keywords: string[];
  possibleDuplicate: boolean;
  duplicateReason: string;
  analysisSource: AnalysisSource;
  analysisProvider: AnalysisProvider;
  analysisStatus: AnalysisStatus;
  priority: PriorityLevel;
  priorityScore: number;
  priorityReason: string;
  priorityReasons: string[];
  analyzedAt: Date;
  status: ReportStatus;
  assignedDepartment: CampusDepartment;
  adminFeedback: string;
  resolutionNote: string;
  statusHistory: StatusHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
  isSample?: boolean;
}

export interface ReportSubmissionInput {
  title: string;
  description: string;
  location: string;
  category: IssueCategory;
  severity: SeverityLevel;
  /** 0 indicates not provided by the reporter. */
  affectedPeople: number;
}

export interface AdminReportUpdateInput {
  status: ReportStatus;
  assignedDepartment: CampusDepartment;
  adminFeedback: string;
  resolutionNote: string;
  historyNote?: string;
}

export interface ExistingReportBrief {
  reportId: string;
  title: string;
  category: string;
  location: string;
  status: string;
}

export interface ReportAnalysisResponse {
  category: IssueCategory;
  summary: string;
  mainProblem: string;
  location: string;
  affectedPeople: number;
  urgency: SeverityLevel;
  urgencyReason: string;
  suggestedDepartment: CampusDepartment;
  proposedSolution: string;
  expectedNextAction: string;
  suggestedActions: string[];
  keywords: string[];
  possibleDuplicate: boolean;
  duplicateReason: string;
  reasoning: string;
  analysisSource: AnalysisSource;
  analysisProvider: AnalysisProvider;
  analysisStatus: AnalysisStatus;
  modelUsed?: string;
  fallbackNotice?: string;
  fallbackReasonCode?: FallbackReasonCode;
  attemptsMade?: number;
  priority: PriorityLevel;
  priorityScore: number;
  priorityReason: string;
  priorityReasons: string[];
  analyzedAt: string;
}

export interface CampusRecommendation {
  title: string;
  category: string;
  affectedLocations: string[];
  urgency: PriorityLevel;
  rationale: string;
  actionPlan: string;
}

export interface CampusIntelligenceResponse {
  executiveSummary: string;
  recommendations: CampusRecommendation[];
  duplicateAlerts: string[];
  source: AnalysisSource;
  modelUsed?: string;
  fallbackNotice?: string;
  fallbackReasonCode?: FallbackReasonCode;
  attemptsMade?: number;
  generatedAt: string;
}

export const FIELD_LIMITS = {
  NAME_MIN: 1,
  NAME_MAX: 100,
  DEPT_MAX: 100,
  TITLE_MIN: 5,
  TITLE_MAX: 150,
  DESCRIPTION_MIN: 15,
  DESCRIPTION_MAX: 2500,
  LOCATION_MIN: 2,
  LOCATION_MAX: 120,
  AFFECTED_MIN: 0,
  AFFECTED_MAX: 50000,
  ADMIN_FEEDBACK_MAX: 1500,
  RESOLUTION_NOTE_MAX: 1500,
  STATUS_HISTORY_MAX: 20,
  HISTORY_NOTE_MAX: 300,
  AI_CATEGORY_MAX: 80,
  AI_SUMMARY_MAX: 600,
  AI_MAIN_PROBLEM_MAX: 300,
  AI_REASONING_MAX: 1000,
  URGENCY_REASON_MAX: 500,
  PROPOSED_SOLUTION_MAX: 600,
  EXPECTED_NEXT_ACTION_MAX: 500,
  PRIORITY_REASON_MAX: 600,
  DUPLICATE_REASON_MAX: 300,
  ARRAY_MAX_ITEMS: 8,
  ARRAY_ITEM_MAX: 300,
} as const;
