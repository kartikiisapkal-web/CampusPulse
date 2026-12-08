import {
  ISSUE_CATEGORIES,
  PRIORITY_LEVELS,
  REPORT_STATUSES,
  type CampusReport,
  type IssueCategory,
  type PriorityLevel,
  type ReportStatus,
} from '../types/index.ts';

export interface CategoryStat {
  category: IssueCategory;
  shortName: string;
  count: number;
  openCount: number;
  resolvedCount: number;
  affectedPeople: number;
}

export interface PriorityStat {
  priority: PriorityLevel;
  count: number;
  color: string;
}

export interface StatusStat {
  status: ReportStatus;
  count: number;
  color: string;
}

export interface TrendPoint {
  dateLabel: string;
  isoDate: string;
  submitted: number;
  resolved: number;
}

export interface LocationHotspot {
  location: string;
  totalReports: number;
  openReports: number;
  criticalOrHigh: number;
  categories: string[];
  totalAffected: number;
}

export interface RisingCategorySignal {
  category: string;
  recentCount: number;
  earlierCount: number;
  openCount: number;
  trendNote: string;
}

export interface CampusAnalyticsSummary {
  totalReports: number;
  openReports: number;
  pendingReports: number;
  inProgressReports: number;
  resolvedReports: number;
  rejectedReports: number;
  criticalAndHighCount: number;
  criticalOpenCount: number;
  duplicateFlaggedCount: number;
  totalAffectedEstimate: number;
  resolutionRate: number;
  topCategory: CategoryStat | null;
  categoryStats: CategoryStat[];
  priorityStats: PriorityStat[];
  statusStats: StatusStat[];
  trendPoints: TrendPoint[];
  mostAffectedLocations: LocationHotspot[];
  repeatedLocations: LocationHotspot[];
  risingCategories: RisingCategorySignal[];
  unresolvedHighPriority: CampusReport[];
  possibleDuplicates: CampusReport[];
}

const SHORT_CATEGORY_LABELS: Record<IssueCategory, string> = {
  'Wi-Fi & Internet': 'Wi-Fi',
  'Classroom Maintenance': 'Classroom',
  'Lab Equipment': 'Labs',
  'Water Supply': 'Water',
  Electricity: 'Power',
  'Canteen Overcrowding': 'Canteen',
  'Cleanliness & Sanitation': 'Sanitation',
  'Other Infrastructure': 'Other',
};

const PRIORITY_COLORS: Record<PriorityLevel, string> = {
  Critical: '#DC2626',
  High: '#EA580C',
  Medium: '#2563EB',
  Low: '#64748B',
};

const STATUS_COLORS: Record<ReportStatus, string> = {
  Submitted: '#D97706',
  'Under Review': '#4F46E5',
  Assigned: '#0891B2',
  'In Progress': '#2563EB',
  Resolved: '#16A34A',
  Rejected: '#E11D48',
};

function isClosedStatus(status: ReportStatus): boolean {
  return status === 'Resolved' || status === 'Rejected';
}

export function computeCampusAnalytics(reports: CampusReport[]): CampusAnalyticsSummary {
  const totalReports = reports.length;
  const pendingReports = reports.filter(
    (r) => r.status === 'Submitted' || r.status === 'Under Review',
  ).length;
  const inProgressReports = reports.filter(
    (r) => r.status === 'Assigned' || r.status === 'In Progress',
  ).length;
  const resolvedReports = reports.filter((r) => r.status === 'Resolved').length;
  const rejectedReports = reports.filter((r) => r.status === 'Rejected').length;
  const openReports = reports.filter((r) => !isClosedStatus(r.status)).length;
  const criticalAndHighCount = reports.filter(
    (r) => r.priority === 'Critical' || r.priority === 'High',
  ).length;
  const criticalOpenCount = reports.filter(
    (r) => r.priority === 'Critical' && !isClosedStatus(r.status),
  ).length;
  const possibleDuplicates = reports.filter((r) => r.possibleDuplicate);
  const totalAffectedEstimate = reports.reduce((sum, r) => sum + (r.affectedPeople || 0), 0);
  const resolutionRate = totalReports > 0 ? Math.round((resolvedReports / totalReports) * 100) : 0;

  // Category distribution
  const categoryStats: CategoryStat[] = ISSUE_CATEGORIES.map((category) => {
    const items = reports.filter((r) => r.category === category);
    const resolved = items.filter((r) => r.status === 'Resolved').length;
    const open = items.filter((r) => !isClosedStatus(r.status)).length;
    return {
      category,
      shortName: SHORT_CATEGORY_LABELS[category],
      count: items.length,
      openCount: open,
      resolvedCount: resolved,
      affectedPeople: items.reduce((s, r) => s + r.affectedPeople, 0),
    };
  }).sort((a, b) => b.count - a.count);

  const topCategory = categoryStats.find((c) => c.count > 0) ?? null;

  // Priority distribution
  const priorityStats: PriorityStat[] = [...PRIORITY_LEVELS].reverse().map((priority) => ({
    priority,
    count: reports.filter((r) => r.priority === priority).length,
    color: PRIORITY_COLORS[priority],
  }));

  // Status distribution
  const statusStats: StatusStat[] = REPORT_STATUSES.map((status) => ({
    status,
    count: reports.filter((r) => r.status === status).length,
    color: STATUS_COLORS[status],
  }));

  // Issue trends over the last 7 days
  const latestTime =
    reports.length > 0
      ? Math.max(...reports.map((r) => r.createdAt.getTime()), Date.now())
      : Date.now();
  const anchorDate = new Date(latestTime);
  anchorDate.setHours(0, 0, 0, 0);

  const trendPoints: TrendPoint[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const day = new Date(anchorDate);
    day.setDate(anchorDate.getDate() - offset);
    const isoDate = day.toISOString().slice(0, 10);
    const dateLabel = day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    const submitted = reports.filter(
      (r) => r.createdAt.toISOString().slice(0, 10) === isoDate,
    ).length;
    const resolved = reports.filter(
      (r) => r.status === 'Resolved' && r.updatedAt.toISOString().slice(0, 10) === isoDate,
    ).length;

    trendPoints.push({ dateLabel, isoDate, submitted, resolved });
  }

  // Campus locations breakdown
  const locMap = new Map<string, CampusReport[]>();
  for (const r of reports) {
    const key = r.location.trim();
    if (!key) continue;
    const existing = locMap.get(key) ?? [];
    existing.push(r);
    locMap.set(key, existing);
  }

  const allLocations: LocationHotspot[] = [...locMap.entries()].map(([location, items]) => ({
    location,
    totalReports: items.length,
    openReports: items.filter((i) => !isClosedStatus(i.status)).length,
    criticalOrHigh: items.filter(
      (i) => (i.priority === 'Critical' || i.priority === 'High') && !isClosedStatus(i.status),
    ).length,
    categories: Array.from(new Set(items.map((i) => i.category))),
    totalAffected: items.reduce((s, i) => s + i.affectedPeople, 0),
  }));

  const mostAffectedLocations = [...allLocations]
    .sort((a, b) => b.totalAffected - a.totalAffected || b.totalReports - a.totalReports)
    .slice(0, 6);

  const repeatedLocations = allLocations
    .filter((h) => h.totalReports >= 2)
    .sort((a, b) => b.totalReports - a.totalReports || b.openReports - a.openReports);

  // Categories with active or increasing reports
  const threeDaysAgo = Date.now() - 3 * 24 * 60 * 60 * 1000;
  const risingCategories: RisingCategorySignal[] = ISSUE_CATEGORIES.map((category) => {
    const items = reports.filter((r) => r.category === category);
    const recentCount = items.filter((r) => r.createdAt.getTime() >= threeDaysAgo).length;
    const earlierCount = items.length - recentCount;
    const openCount = items.filter((r) => !isClosedStatus(r.status)).length;
    const trendNote =
      recentCount > earlierCount
        ? `${recentCount} report(s) in the last 3 days (up from ${earlierCount} prior)`
        : `${openCount} unresolved report(s) across ${items.length} total submission(s)`;

    return { category, recentCount, earlierCount, openCount, trendNote };
  })
    .filter((c) => c.recentCount > 0 || c.openCount > 0)
    .sort((a, b) => b.recentCount - a.recentCount || b.openCount - a.openCount)
    .slice(0, 4);

  const unresolvedHighPriority = reports
    .filter((r) => !isClosedStatus(r.status) && (r.priority === 'Critical' || r.priority === 'High'))
    .sort((a, b) => b.priorityScore - a.priorityScore);

  return {
    totalReports,
    openReports,
    pendingReports,
    inProgressReports,
    resolvedReports,
    rejectedReports,
    criticalAndHighCount,
    criticalOpenCount,
    duplicateFlaggedCount: possibleDuplicates.length,
    totalAffectedEstimate,
    resolutionRate,
    topCategory,
    categoryStats,
    priorityStats,
    statusStats,
    trendPoints,
    mostAffectedLocations,
    repeatedLocations,
    risingCategories,
    unresolvedHighPriority,
    possibleDuplicates,
  };
}
