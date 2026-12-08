import type { IncomingMessage, ServerResponse } from 'http';
import { generateCampusIntelligence } from '../server/aiAnalyzer.ts';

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
    if (!Array.isArray(body.reports)) {
      res.status(400).json({ error: 'Expected reports array.' });
      return;
    }

    const result = await generateCampusIntelligence(body.reports);
    res.status(200).json(result);
  } catch (error) {
    console.error('[Vercel /api/campus-intelligence] Error:', error);
    res.status(500).json({ error: 'Failed to generate campus intelligence.' });
  }
}
