import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  analyzeCampusReport,
  generateCampusIntelligence,
  PRIMARY_GEMINI_MODEL,
  SECONDARY_GEMINI_MODEL,
} from './server/aiAnalyzer.ts';
import { FIELD_LIMITS, ISSUE_CATEGORIES, SEVERITY_LEVELS } from './src/types/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'CampusPulse API',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
      geminiModels: {
        primary: PRIMARY_GEMINI_MODEL,
        secondary: SECONDARY_GEMINI_MODEL,
      },
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/analyze-report', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'Invalid request payload.' });
        return;
      }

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

      if (title.length < FIELD_LIMITS.TITLE_MIN || title.length > FIELD_LIMITS.TITLE_MAX) {
        res.status(400).json({
          error: `Issue title must be between ${FIELD_LIMITS.TITLE_MIN} and ${FIELD_LIMITS.TITLE_MAX} characters.`,
        });
        return;
      }
      if (description.length < FIELD_LIMITS.DESCRIPTION_MIN || description.length > FIELD_LIMITS.DESCRIPTION_MAX) {
        res.status(400).json({
          error: `Description must be between ${FIELD_LIMITS.DESCRIPTION_MIN} and ${FIELD_LIMITS.DESCRIPTION_MAX} characters.`,
        });
        return;
      }
      if (location.length < FIELD_LIMITS.LOCATION_MIN || location.length > FIELD_LIMITS.LOCATION_MAX) {
        res.status(400).json({
          error: `Campus location must be between ${FIELD_LIMITS.LOCATION_MIN} and ${FIELD_LIMITS.LOCATION_MAX} characters.`,
        });
        return;
      }
      if (!(ISSUE_CATEGORIES as readonly string[]).includes(category)) {
        res.status(400).json({ error: 'Invalid issue category selected.' });
        return;
      }
      if (!(SEVERITY_LEVELS as readonly string[]).includes(severity)) {
        res.status(400).json({ error: 'Invalid severity level selected.' });
        return;
      }
      if (
        !Number.isFinite(affectedPeople) ||
        affectedPeople < FIELD_LIMITS.AFFECTED_MIN ||
        affectedPeople > FIELD_LIMITS.AFFECTED_MAX
      ) {
        res.status(400).json({
          error: `Affected people must be a number between ${FIELD_LIMITS.AFFECTED_MIN} and ${FIELD_LIMITS.AFFECTED_MAX}.`,
        });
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

      res.json(result);
    } catch (error) {
      console.error('[POST /api/analyze-report] Error:', error);
      res.status(500).json({
        error: 'Failed to analyze the campus report. Please try again.',
      });
    }
  });

  app.post('/api/campus-intelligence', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      if (!body || !Array.isArray(body.reports)) {
        res.status(400).json({ error: 'Invalid request payload: expected a reports array.' });
        return;
      }

      const result = await generateCampusIntelligence(body.reports);
      res.json(result);
    } catch (error) {
      console.error('[POST /api/campus-intelligence] Error:', error);
      res.status(500).json({
        error: 'Failed to generate campus intelligence recommendations.',
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CampusPulse server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CampusPulse server:', err);
  process.exit(1);
});
