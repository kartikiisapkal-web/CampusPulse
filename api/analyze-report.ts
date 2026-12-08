import type { IncomingMessage, ServerResponse } from 'http';
import { analyzeCampusReport } from '../server/aiAnalyzer.ts';
import { FIELD_LIMITS, ISSUE_CATEGORIES, SEVERITY_LEVELS } from '../src/types/index.ts';

interface VercelRequest extends IncomingMessage {
  method?: string;
  body?: Record<string, unknown>;
}

interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse;
  json: (data: unknown) => void;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const body = req.body ?? {};
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const location = typeof body.location === 'string' ? body.location.trim() : '';
    const category = typeof body.category === 'string' ? body.category.trim() : '';
    const severity = typeof body.severity === 'string' ? body.severity.trim() : '';
    const rawAffected = body.affectedPeople;
    const affectedPeople =
      rawAffected === undefined || rawAffected === null || rawAffected === ''
        ? 0
        : Number(rawAffected);

    if (
      title.length < FIELD_LIMITS.TITLE_MIN ||
      description.length < FIELD_LIMITS.DESCRIPTION_MIN ||
      location.length < FIELD_LIMITS.LOCATION_MIN ||
      !(ISSUE_CATEGORIES as readonly string[]).includes(category) ||
      !(SEVERITY_LEVELS as readonly string[]).includes(severity) ||
      !Number.isFinite(affectedPeople) ||
      affectedPeople < FIELD_LIMITS.AFFECTED_MIN ||
      affectedPeople > FIELD_LIMITS.AFFECTED_MAX
    ) {
      res.status(400).json({ error: 'Invalid report submission fields.' });
      return;
    }

    const result = await analyzeCampusReport({
      title,
      description,
      location,
      category: category as (typeof ISSUE_CATEGORIES)[number],
      severity: severity as (typeof SEVERITY_LEVELS)[number],
      affectedPeople,
      existingReports: Array.isArray(body.existingReports) ? body.existingReports : [],
    });

    res.status(200).json(result);
  } catch (error) {
    console.error('[Vercel /api/analyze-report] Error:', error);
    res.status(500).json({ error: 'Failed to analyze campus report.' });
  }
}
