import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  CAMPUS_DEPARTMENTS,
  FIELD_LIMITS,
  ISSUE_CATEGORIES,
  SEVERITY_LEVELS,
  type CampusDepartment,
  type CampusIntelligenceResponse,
  type CampusRecommendation,
  type ExistingReportBrief,
  type FallbackReasonCode,
  type IssueCategory,
  type PriorityLevel,
  type ReportAnalysisResponse,
  type SeverityLevel,
} from '../src/types/index.ts';
import { calculatePriority } from '../src/lib/priorityEngine.ts';
import {
  extractImportantKeywords,
  mapCategoryToDepartment,
  runRuleBasedAnalysis,
} from '../src/lib/fallbackAnalyzer.ts';

export const PRIMARY_GEMINI_MODEL =
  process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen';
export const SECONDARY_GEMINI_MODEL = 'gemini-3.1-flash-lite';

export interface GeminiExecutionOptions {
  /**
   * Optional override used strictly by automated tests to verify both
   * Gemini success and 503 fallback code paths deterministically.
   */
  generateContentOverride?: (params: {
    model: string;
    contents: string;
    config: Record<string, unknown>;
  }) => Promise<{ text?: string }>;
  /** Optional custom sleep function (e.g., 0ms in automated tests). */
  sleepFn?: (ms: number) => Promise<void>;
  /** Optional API key presence override for testing missing-key fallback. */
  apiKeyOverride?: string | null;
}

const GEMINI_REQUEST_TIMEOUT_MS = 12_000;

interface ParsedGeminiError {
  status?: number;
  statusText?: string;
  message: string;
  shouldRetry: boolean;
  reasonCode: FallbackReasonCode;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createGeminiClient(apiKeyOverride?: string | null): GoogleGenAI | null {
  const apiKey =
    apiKeyOverride !== undefined ? apiKeyOverride?.trim() : process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: GEMINI_REQUEST_TIMEOUT_MS,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseGeminiError(err: unknown): ParsedGeminiError {
  const rawMessage = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  let status: number | undefined =
    typeof (err as { status?: unknown })?.status === 'number'
      ? (err as { status: number }).status
      : undefined;
  let statusText: string | undefined;
  let cleanMessage = rawMessage;

  // Extract structured JSON payload if embedded inside SDK error message
  const jsonStart = rawMessage.indexOf('{');
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(rawMessage.slice(jsonStart)) as {
        error?: { code?: number; message?: string; status?: string };
      };
      if (parsed?.error) {
        if (typeof parsed.error.code === 'number') status = parsed.error.code;
        if (typeof parsed.error.status === 'string') statusText = parsed.error.status;
        if (typeof parsed.error.message === 'string') cleanMessage = parsed.error.message;
      }
    } catch {
      // Fall back to pattern matching on rawMessage
    }
  }

  const combined = `${status ?? ''} ${statusText ?? ''} ${cleanMessage} ${rawMessage}`;

  if (
    status === 503 ||
    /503|UNAVAILABLE|high demand|overloaded|temporarily unavailable/i.test(combined)
  ) {
    return {
      status: 503,
      statusText: statusText || 'UNAVAILABLE',
      message: cleanMessage,
      shouldRetry: true,
      reasonCode: 'HIGH_DEMAND_503',
    };
  }

  // Separate quota/rate-limit (429) from temporary 503 overload:
  // Do not hammer the API with repeated retries when quota or RPM limit is hit.
  if (status === 429 || /429|RESOURCE_EXHAUSTED|rate limit|quota/i.test(combined)) {
    return {
      status: 429,
      statusText: statusText || 'RESOURCE_EXHAUSTED',
      message: cleanMessage,
      shouldRetry: false,
      reasonCode: 'RATE_LIMIT_429',
    };
  }

  if (
    status === 401 ||
    status === 403 ||
    /API_KEY_INVALID|PERMISSION_DENIED|unauthorized|forbidden/i.test(combined)
  ) {
    return {
      status,
      statusText,
      message: cleanMessage,
      shouldRetry: false,
      reasonCode: 'AUTH_ERROR',
    };
  }

  if (
    status === 500 ||
    status === 502 ||
    status === 504 ||
    /ECONNRESET|ETIMEDOUT|AbortError|timed out|fetch failed|network|timeout/i.test(combined)
  ) {
    return {
      status,
      statusText,
      message: cleanMessage,
      shouldRetry: true,
      reasonCode: 'UPSTREAM_ERROR',
    };
  }

  return {
    status,
    statusText,
    message: cleanMessage,
    shouldRetry: false,
    reasonCode: 'UPSTREAM_ERROR',
  };
}

function buildFallbackNotice(parsed: ParsedGeminiError, attemptsMade: number): string {
  const attemptLabel =
    attemptsMade === 1 ? '1 attempt' : `${attemptsMade} limited retry attempts`;

  switch (parsed.reasonCode) {
    case 'HIGH_DEMAND_503':
      return `Gemini AI returned HTTP 503 (temporary server high demand) after ${attemptLabel}. Displaying Rule-Based Analysis derived directly from the submitted report instead.`;
    case 'RATE_LIMIT_429':
      return 'Gemini AI quota or rate limit was reached (HTTP 429 RESOURCE_EXHAUSTED). Retries were skipped to avoid unnecessary requests. Displaying Rule-Based Analysis derived directly from the submitted report instead.';
    case 'AUTH_ERROR':
      return 'Gemini API authentication failed on the server. Verify GEMINI_API_KEY in server secrets. Displaying Rule-Based Analysis instead.';
    case 'NOT_CONFIGURED':
      return 'Gemini API key is not configured on the server. Displaying Rule-Based Analysis instead.';
    default:
      return `Gemini AI could not complete the request after ${attemptLabel}. Displaying Rule-Based Analysis instead.`;
  }
}

interface RetryResult {
  text: string;
  modelUsed: string;
  attemptsMade: number;
}

class GeminiAttemptError extends Error {
  parsed: ParsedGeminiError;
  attemptsMade: number;

  constructor(parsed: ParsedGeminiError, attemptsMade: number) {
    super(parsed.message);
    this.parsed = parsed;
    this.attemptsMade = attemptsMade;
  }
}

/**
 * Safe bounded retry with exponential backoff + jitter for temporary 503/429 errors:
 * - Attempt 1: PRIMARY_GEMINI_MODEL (gemini-4-hydrogen, ThinkingLevel.LOW)
 * - Attempt 2: PRIMARY_GEMINI_MODEL after ~800-1000ms backoff
 * - Attempt 3: SECONDARY_GEMINI_MODEL (gemini-3.1-flash-lite, ThinkingLevel.MINIMAL) after ~1600-1800ms backoff
 * Non-transient errors (e.g. 400/403 auth errors) stop immediately on Attempt 1.
 */
async function executeGeminiWithSafeRetry(
  ai: GoogleGenAI | null,
  params: {
    contents: string;
    systemInstruction: string;
    responseSchema: Record<string, unknown>;
  },
  options?: GeminiExecutionOptions,
): Promise<RetryResult> {
  const sleep = options?.sleepFn ?? defaultSleep;

  const attemptPlan: Array<{
    model: string;
    thinkingLevel: ThinkingLevel;
    backoffBeforeMs: number;
  }> = [
    { model: PRIMARY_GEMINI_MODEL, thinkingLevel: ThinkingLevel.LOW, backoffBeforeMs: 0 },
    { model: PRIMARY_GEMINI_MODEL, thinkingLevel: ThinkingLevel.LOW, backoffBeforeMs: 800 },
  ];

  if (SECONDARY_GEMINI_MODEL !== PRIMARY_GEMINI_MODEL) {
    attemptPlan.push({
      model: SECONDARY_GEMINI_MODEL,
      thinkingLevel: ThinkingLevel.MINIMAL,
      backoffBeforeMs: 1600,
    });
  }

  let lastParsed: ParsedGeminiError | null = null;
  let attemptsMade = 0;

  for (const step of attemptPlan) {
    if (step.backoffBeforeMs > 0) {
      const jitterMs = Math.floor(Math.random() * 200);
      await sleep(step.backoffBeforeMs + jitterMs);
    }

    attemptsMade += 1;

    const config: Record<string, unknown> = {
      systemInstruction: params.systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: params.responseSchema,
      thinkingConfig: { thinkingLevel: step.thinkingLevel },
    };

    try {
      const response = options?.generateContentOverride
        ? await options.generateContentOverride({
            model: step.model,
            contents: params.contents,
            config,
          })
        : await ai!.models.generateContent({
            model: step.model,
            contents: params.contents,
            config,
          });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error(`Empty response from ${step.model}.`);
      }

      return {
        text: rawText,
        modelUsed: step.model,
        attemptsMade,
      };
    } catch (err) {
      const parsed = parseGeminiError(err);
      lastParsed = parsed;

      console.warn(
        `[CampusPulse Gemini] Attempt ${attemptsMade}/${attemptPlan.length} (${step.model}) failed: ${parsed.reasonCode}${parsed.status ? ` (${parsed.status})` : ''} — ${parsed.message.slice(0, 140)}`,
      );

      if (!parsed.shouldRetry) {
        throw new GeminiAttemptError(parsed, attemptsMade);
      }
    }
  }

  throw new GeminiAttemptError(
    lastParsed ?? {
      message: 'Gemini API request failed.',
      shouldRetry: true,
      reasonCode: 'UPSTREAM_ERROR',
    },
    attemptsMade,
  );
}

function clampString(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return fallback;
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen - 1).trimEnd()}…` : cleaned;
}

function normalizeCategory(value: unknown, fallback: IssueCategory): IssueCategory {
  if (typeof value === 'string') {
    const exact = ISSUE_CATEGORIES.find((c) => c.toLowerCase() === value.trim().toLowerCase());
    if (exact) return exact;
  }
  return fallback;
}

function normalizeLevel(value: unknown, fallback: SeverityLevel): SeverityLevel {
  if (typeof value === 'string') {
    const exact = SEVERITY_LEVELS.find((l) => l.toLowerCase() === value.trim().toLowerCase());
    if (exact) return exact;
  }
  return fallback;
}

function sanitizeStringList(value: unknown, maxItems: number, maxLen: number, fallback: string[]): string[] {
  if (!Array.isArray(value)) return fallback;
  const cleaned = value
    .map((item) => clampString(item, maxLen))
    .filter((item) => item.length > 0)
    .slice(0, maxItems);
  return cleaned.length > 0 ? cleaned : fallback;
}

const ASSIGNABLE_DEPARTMENTS = CAMPUS_DEPARTMENTS.filter((d) => d !== 'Unassigned');

function normalizeSuggestedDepartment(
  value: unknown,
  fallbackCategory: IssueCategory,
): CampusDepartment {
  if (typeof value === 'string') {
    const exact = ASSIGNABLE_DEPARTMENTS.find(
      (dept) => dept.toLowerCase() === value.trim().toLowerCase(),
    );
    if (exact) return exact;
  }
  return mapCategoryToDepartment(fallbackCategory);
}

function runRuleBasedReportFallback(
  input: {
    title: string;
    description: string;
    location: string;
    category: IssueCategory;
    severity: SeverityLevel;
    affectedPeople: number;
    existingReports: ExistingReportBrief[];
  },
  fallbackNotice: string,
  fallbackReasonCode: FallbackReasonCode,
  attemptsMade: number,
): ReportAnalysisResponse {
  return runRuleBasedAnalysis(
    {
      title: input.title,
      description: input.description,
      location: input.location,
      category: input.category,
      severity: input.severity,
      affectedPeople: input.affectedPeople,
    },
    input.existingReports,
    {
      fallbackNotice,
      fallbackReasonCode,
      attemptsMade,
    },
  );
}

export async function analyzeCampusReport(
  rawInput: {
    title: string;
    description: string;
    location: string;
    category: IssueCategory;
    severity: SeverityLevel;
    affectedPeople: number;
    existingReports?: ExistingReportBrief[];
  },
  options?: GeminiExecutionOptions,
): Promise<ReportAnalysisResponse> {
  const title = clampString(rawInput.title, FIELD_LIMITS.TITLE_MAX);
  const description = clampString(rawInput.description, FIELD_LIMITS.DESCRIPTION_MAX);
  const location = clampString(rawInput.location, FIELD_LIMITS.LOCATION_MAX);
  const category = normalizeCategory(rawInput.category, 'Other Infrastructure');
  const severity = normalizeLevel(rawInput.severity, 'Medium');
  const rawAffected =
    rawInput.affectedPeople === undefined || rawInput.affectedPeople === null
      ? 0
      : Number(rawInput.affectedPeople);
  const affectedPeople = Number.isFinite(rawAffected)
    ? Math.max(FIELD_LIMITS.AFFECTED_MIN, Math.min(FIELD_LIMITS.AFFECTED_MAX, Math.round(rawAffected)))
    : 0;

  const existingReports: ExistingReportBrief[] = Array.isArray(rawInput.existingReports)
    ? rawInput.existingReports.slice(0, 30).map((r) => ({
        reportId: clampString(r.reportId, 128),
        title: clampString(r.title, 150),
        category: clampString(r.category, 80),
        location: clampString(r.location, 120),
        status: clampString(r.status, 30),
      }))
    : [];

  const sanitizedInput = {
    title,
    description,
    location,
    category,
    severity,
    affectedPeople,
    existingReports,
  };

  const ai = options?.generateContentOverride
    ? null
    : createGeminiClient(options?.apiKeyOverride);

  if (!ai && !options?.generateContentOverride) {
    return runRuleBasedReportFallback(
      sanitizedInput,
      buildFallbackNotice(
        { message: 'Missing GEMINI_API_KEY', shouldRetry: false, reasonCode: 'NOT_CONFIGURED' },
        0,
      ),
      'NOT_CONFIGURED',
      0,
    );
  }

  try {
    const promptPayload = {
      submittedReport: {
        title,
        description,
        location,
        studentSelectedCategory: category,
        studentSelectedSeverity: severity,
        estimatedAffectedStudents:
          affectedPeople > 0 ? affectedPeople : 'Not specified by reporter',
      },
      recentExistingCampusReports: existingReports,
    };

    const result = await executeGeminiWithSafeRetry(
      ai,
      {
        contents: `Analyze this newly submitted campus infrastructure report and compare it against recent existing campus reports:\n${JSON.stringify(promptPayload, null, 2)}`,
        systemInstruction:
          'You are CampusPulse, a campus operations triage analyst. Analyze ONLY the facts stated in the submitted report and recentExistingCampusReports. Never invent room numbers, affected student counts, dates, hardware models, or claim that an issue has already been fixed. Choose the best matching category and suggestedDepartment from the exact allowed lists. Provide a clear 1-2 sentence summary, concise main problem, urgency estimate (Low, Medium, High, Critical), a clear urgencyReason explaining why that urgency applies, a practical problem-specific proposedSolution, a concrete expectedNextAction for the assigned department, 3-4 practical resolution steps (suggestedActions), duplicate assessment, and concise reasoning.',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            category: {
              type: Type.STRING,
              description: `Must be one of: ${ISSUE_CATEGORIES.join(', ')}`,
            },
            summary: {
              type: Type.STRING,
              description: 'Short factual summary grounded only in the submitted report (max 2 sentences).',
            },
            mainProblem: {
              type: Type.STRING,
              description: 'Concise statement of the root problem.',
            },
            urgency: {
              type: Type.STRING,
              description: 'One of: Low, Medium, High, Critical',
            },
            urgencyReason: {
              type: Type.STRING,
              description: 'Clear, factual reason explaining why the estimated urgency level was assigned.',
            },
            suggestedDepartment: {
              type: Type.STRING,
              description: `Responsible campus department. Must be one of: ${ASSIGNABLE_DEPARTMENTS.join(', ')}`,
            },
            proposedSolution: {
              type: Type.STRING,
              description:
                'Practical problem-specific solution recommendation tailored to the reported issue and location. Never claim the issue is already fixed.',
            },
            expectedNextAction: {
              type: Type.STRING,
              description:
                'Concrete immediate next action expected from the assigned campus department. Never claim the issue is resolved.',
            },
            suggestedActions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 to 4 practical, problem-specific steps to solve the reported issue.',
            },
            keywords: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 to 6 concise important keywords extracted directly from the report.',
            },
            possibleDuplicate: {
              type: Type.BOOLEAN,
              description: 'True only if an existing open report describes the same issue at the same or overlapping location.',
            },
            duplicateReason: {
              type: Type.STRING,
              description: 'Explanation referencing the matching existing report title/location, or stating no duplicate was found.',
            },
            reasoning: {
              type: Type.STRING,
              description: 'Concise factual explanation for the urgency estimate and categorization.',
            },
          },
          required: [
            'category',
            'summary',
            'mainProblem',
            'urgency',
            'urgencyReason',
            'suggestedDepartment',
            'proposedSolution',
            'expectedNextAction',
            'suggestedActions',
            'keywords',
            'possibleDuplicate',
            'duplicateReason',
            'reasoning',
          ],
        },
      },
      options,
    );

    const parsed = JSON.parse(result.text) as Record<string, unknown>;

    const aiCategory = normalizeCategory(parsed.category, category);
    const aiUrgency = normalizeLevel(parsed.urgency, severity);
    const suggestedDepartment = normalizeSuggestedDepartment(parsed.suggestedDepartment, aiCategory);
    const summary = clampString(parsed.summary, FIELD_LIMITS.AI_SUMMARY_MAX);
    const mainProblem = clampString(parsed.mainProblem, FIELD_LIMITS.AI_MAIN_PROBLEM_MAX, title);
    const reasoning = clampString(parsed.reasoning, FIELD_LIMITS.AI_REASONING_MAX);
    const urgencyReason = clampString(
      parsed.urgencyReason,
      FIELD_LIMITS.URGENCY_REASON_MAX,
      reasoning || `${aiUrgency} urgency estimated based on the reported details.`,
    );
    const possibleDuplicate = typeof parsed.possibleDuplicate === 'boolean' ? parsed.possibleDuplicate : false;
    const duplicateReason = clampString(
      parsed.duplicateReason,
      FIELD_LIMITS.DUPLICATE_REASON_MAX,
      possibleDuplicate
        ? 'Similar open campus report identified by AI comparison.'
        : 'No similar existing reports found.',
    );
    const suggestedActions = sanitizeStringList(
      parsed.suggestedActions,
      FIELD_LIMITS.ARRAY_MAX_ITEMS,
      FIELD_LIMITS.ARRAY_ITEM_MAX,
      [`Dispatch ${suggestedDepartment} to inspect the reported ${aiCategory.toLowerCase()} issue at ${location}.`],
    );
    const proposedSolution = clampString(
      parsed.proposedSolution,
      FIELD_LIMITS.PROPOSED_SOLUTION_MAX,
      `${suggestedDepartment} department should inspect the reported ${aiCategory.toLowerCase()} issue at ${location} and coordinate repairs after on-site verification.`,
    );
    const expectedNextAction = clampString(
      parsed.expectedNextAction,
      FIELD_LIMITS.EXPECTED_NEXT_ACTION_MAX,
      `${suggestedDepartment} team should inspect ${location} on site, verify root causes, and post diagnostic findings in CampusPulse.`,
    );
    const keywords = sanitizeStringList(
      parsed.keywords,
      FIELD_LIMITS.ARRAY_MAX_ITEMS,
      60,
      extractImportantKeywords(title, description, aiCategory),
    );

    if (!summary || !reasoning) {
      throw new Error('Gemini JSON response failed required field validation.');
    }

    const priorityResult = calculatePriority({
      severity,
      affectedPeople,
      aiUrgency,
      possibleDuplicate,
    });

    const priorityReason = clampString(
      priorityResult.priorityReasons.join('; '),
      FIELD_LIMITS.PRIORITY_REASON_MAX,
    );

    return {
      category: aiCategory,
      summary,
      mainProblem,
      location,
      affectedPeople,
      urgency: aiUrgency,
      urgencyReason,
      suggestedDepartment,
      proposedSolution,
      expectedNextAction,
      suggestedActions,
      keywords,
      possibleDuplicate,
      duplicateReason,
      reasoning,
      analysisSource: 'gemini',
      analysisProvider: 'Gemini AI',
      analysisStatus: 'Gemini Completed',
      modelUsed: result.modelUsed,
      attemptsMade: result.attemptsMade,
      priority: priorityResult.priority,
      priorityScore: priorityResult.priorityScore,
      priorityReason,
      priorityReasons: priorityResult.priorityReasons,
      analyzedAt: new Date().toISOString(),
    };
  } catch (err) {
    const attemptErr =
      err instanceof GeminiAttemptError
        ? err
        : new GeminiAttemptError(parseGeminiError(err), 1);

    return runRuleBasedReportFallback(
      sanitizedInput,
      buildFallbackNotice(attemptErr.parsed, attemptErr.attemptsMade),
      attemptErr.parsed.reasonCode,
      attemptErr.attemptsMade,
    );
  }
}

export interface IntelligenceReportInput {
  reportId: string;
  title: string;
  category: string;
  location: string;
  priority: PriorityLevel;
  status: string;
  affectedPeople: number;
  possibleDuplicate: boolean;
  createdAtIso: string;
}

function runRuleBasedIntelligenceFallback(
  reports: IntelligenceReportInput[],
  fallbackNotice: string,
  fallbackReasonCode: FallbackReasonCode,
  attemptsMade: number,
): CampusIntelligenceResponse {
  if (reports.length === 0) {
    return {
      executiveSummary: 'No campus issue reports are currently available for intelligence synthesis.',
      recommendations: [],
      duplicateAlerts: [],
      source: 'rule-fallback',
      fallbackNotice,
      fallbackReasonCode,
      attemptsMade,
      generatedAt: new Date().toISOString(),
    };
  }

  const byCategory = new Map<string, IntelligenceReportInput[]>();
  const byLocation = new Map<string, IntelligenceReportInput[]>();

  for (const r of reports) {
    const catList = byCategory.get(r.category) ?? [];
    catList.push(r);
    byCategory.set(r.category, catList);

    const locKey = r.location.trim();
    const locList = byLocation.get(locKey) ?? [];
    locList.push(r);
    byLocation.set(locKey, locList);
  }

  const sortedCategories = [...byCategory.entries()].sort((a, b) => b[1].length - a[1].length);
  const repeatedLocations = [...byLocation.entries()]
    .filter(([, list]) => list.length >= 2)
    .sort((a, b) => b[1].length - a[1].length);

  const recommendations: CampusRecommendation[] = [];

  const isClosedStatus = (status: string) => status === 'Resolved' || status === 'Rejected';

  for (const [cat, items] of sortedCategories.slice(0, 3)) {
    const openItems = items.filter((i) => !isClosedStatus(i.status));
    const locations = Array.from(new Set(items.map((i) => i.location))).slice(0, 4);
    const hasCritical = openItems.some((i) => i.priority === 'Critical');
    const hasHigh = openItems.some((i) => i.priority === 'High');
    const totalAffected = items.reduce((acc, i) => acc + Math.max(0, i.affectedPeople), 0);

    recommendations.push({
      title: `Audit recurring ${cat} incidents`,
      category: cat,
      affectedLocations: locations,
      urgency: hasCritical ? 'Critical' : hasHigh ? 'High' : 'Medium',
      rationale: `${items.length} total report(s) (${openItems.length} currently unresolved) recorded under ${cat}${totalAffected > 0 ? `, impacting ${totalAffected} reported students/staff` : ''}.`,
      actionPlan: `Conduct a targeted preventive inspection across ${locations.join(', ')} and establish a maintenance checklist to resolve root causes rather than individual tickets.`,
    });
  }

  for (const [loc, items] of repeatedLocations.slice(0, 2)) {
    const categories = Array.from(new Set(items.map((i) => i.category)));
    recommendations.push({
      title: `Facility inspection for ${loc}`,
      category: categories[0] ?? 'Other Infrastructure',
      affectedLocations: [loc],
      urgency: items.some((i) => i.priority === 'Critical' && !isClosedStatus(i.status)) ? 'Critical' : 'High',
      rationale: `${loc} has ${items.length} reports spanning ${categories.join(', ')}, indicating a localized infrastructure hotspot.`,
      actionPlan: `Schedule a multi-trade campus facilities walk-through at ${loc} to resolve all clustered issues in one maintenance window.`,
    });
  }

  const duplicateAlerts = reports
    .filter((r) => r.possibleDuplicate && !isClosedStatus(r.status))
    .slice(0, 5)
    .map((r) => `"${r.title}" at ${r.location} (${r.category}) flagged as a possible duplicate of an existing campus issue.`);

  const topCat = sortedCategories[0];
  const openCount = reports.filter((r) => !isClosedStatus(r.status)).length;

  return {
    executiveSummary: `Analyzed ${reports.length} actual stored campus report(s) (${openCount} open). ${topCat[0]} leads volume with ${topCat[1].length} report(s)${repeatedLocations.length > 0 ? `, with repeated complaints concentrated at ${repeatedLocations[0][0]}` : ''}.`,
    recommendations: recommendations.slice(0, 5),
    duplicateAlerts,
    source: 'rule-fallback',
    fallbackNotice,
    fallbackReasonCode,
    attemptsMade,
    generatedAt: new Date().toISOString(),
  };
}

export async function generateCampusIntelligence(
  rawReports: IntelligenceReportInput[],
  options?: GeminiExecutionOptions,
): Promise<CampusIntelligenceResponse> {
  const reports: IntelligenceReportInput[] = Array.isArray(rawReports)
    ? rawReports.slice(0, 80).map((r) => {
        const rawAff = Number(r.affectedPeople);
        return {
          reportId: clampString(r.reportId, 128),
          title: clampString(r.title, 150),
          category: clampString(r.category, 80),
          location: clampString(r.location, 120),
          priority: normalizeLevel(r.priority, 'Medium'),
          status: clampString(r.status, 30),
          affectedPeople: Number.isFinite(rawAff)
            ? Math.max(0, Math.min(50000, Math.round(rawAff)))
            : 0,
          possibleDuplicate: Boolean(r.possibleDuplicate),
          createdAtIso: clampString(r.createdAtIso, 40),
        };
      })
    : [];

  if (reports.length === 0) {
    return {
      executiveSummary: 'Submit or load campus reports to generate operational recommendations.',
      recommendations: [],
      duplicateAlerts: [],
      source: 'rule-fallback',
      generatedAt: new Date().toISOString(),
    };
  }

  const ai = options?.generateContentOverride
    ? null
    : createGeminiClient(options?.apiKeyOverride);

  if (!ai && !options?.generateContentOverride) {
    return runRuleBasedIntelligenceFallback(
      reports,
      buildFallbackNotice(
        { message: 'Missing GEMINI_API_KEY', shouldRetry: false, reasonCode: 'NOT_CONFIGURED' },
        0,
      ),
      'NOT_CONFIGURED',
      0,
    );
  }

  try {
    const result = await executeGeminiWithSafeRetry(
      ai,
      {
        contents: `Analyze these actual campus issue reports and produce grounded, actionable infrastructure recommendations for campus administrators:\n${JSON.stringify(reports, null, 2)}`,
        systemInstruction:
          'You are CampusPulse Strategic Facilities Intelligence. Generate practical recommendations strictly grounded in the provided JSON array of actual campus reports. Never invent buildings, counts, or complaints not present in the input data. Identify systemic patterns across repeated locations, dominant categories, unresolved high/critical issues, and potential duplicate clusters.',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveSummary: {
              type: Type.STRING,
              description: '2-3 sentence executive briefing citing exact counts, categories, and locations from the data.',
            },
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  category: { type: Type.STRING },
                  affectedLocations: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  urgency: {
                    type: Type.STRING,
                    description: 'One of: Low, Medium, High, Critical',
                  },
                  rationale: { type: Type.STRING },
                  actionPlan: { type: Type.STRING },
                },
                required: ['title', 'category', 'affectedLocations', 'urgency', 'rationale', 'actionPlan'],
              },
            },
            duplicateAlerts: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'List of overlapping or duplicate report patterns found in the input.',
            },
          },
          required: ['executiveSummary', 'recommendations', 'duplicateAlerts'],
        },
      },
      options,
    );

    const parsed = JSON.parse(result.text) as Record<string, unknown>;
    const executiveSummary = clampString(parsed.executiveSummary, 800);
    const rawRecs = Array.isArray(parsed.recommendations) ? parsed.recommendations : [];

    const recommendations: CampusRecommendation[] = rawRecs
      .slice(0, 6)
      .map((item) => {
        const rec = item as Record<string, unknown>;
        return {
          title: clampString(rec.title, 140, 'Infrastructure Inspection'),
          category: clampString(rec.category, 80, 'Other Infrastructure'),
          affectedLocations: sanitizeStringList(rec.affectedLocations, 5, 100, ['Campus-wide']),
          urgency: normalizeLevel(rec.urgency, 'Medium'),
          rationale: clampString(rec.rationale, 500, 'Based on submitted campus reports.'),
          actionPlan: clampString(rec.actionPlan, 500, 'Dispatch campus maintenance team for verification.'),
        };
      })
      .filter((r) => r.title.length > 0);

    const duplicateAlerts = sanitizeStringList(parsed.duplicateAlerts, 6, 260, []);

    if (!executiveSummary || recommendations.length === 0) {
      throw new Error('Gemini intelligence output was incomplete.');
    }

    return {
      executiveSummary,
      recommendations,
      duplicateAlerts,
      source: 'gemini',
      modelUsed: result.modelUsed,
      attemptsMade: result.attemptsMade,
      generatedAt: new Date().toISOString(),
    };
  } catch (err) {
    const attemptErr =
      err instanceof GeminiAttemptError
        ? err
        : new GeminiAttemptError(parseGeminiError(err), 1);

    return runRuleBasedIntelligenceFallback(
      reports,
      buildFallbackNotice(attemptErr.parsed, attemptErr.attemptsMade),
      attemptErr.parsed.reasonCode,
      attemptErr.attemptsMade,
    );
  }
}
