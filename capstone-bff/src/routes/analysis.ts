import { Router } from 'express';
import { AI_UNAVAILABLE_MESSAGE, runAnalysisSection } from '../ai/analysis-runner.js';
import { buildModelInput } from '../ai/build-model-input.js';
import { createBedrockConverse, type ConverseFn } from '../ai/bedrock-client.js';
import type { AnalysisSection } from '../ai/prompts.js';
import { requireSession } from '../middleware/require-session.js';

function readBody(req: { body?: Record<string, unknown> }): {
  leadId: string;
  lead: Record<string, unknown> | undefined;
  activities: Record<string, unknown>[] | undefined;
  extras: Record<string, unknown> | undefined;
} {
  const leadId = String(req.body?.leadId ?? '').trim();
  const lead =
    req.body?.lead && typeof req.body.lead === 'object'
      ? (req.body.lead as Record<string, unknown>)
      : undefined;
  const activities = Array.isArray(req.body?.activities)
    ? (req.body.activities as Record<string, unknown>[])
    : undefined;
  const extras =
    req.body?.options && typeof req.body.options === 'object'
      ? (req.body.options as Record<string, unknown>)
      : undefined;
  return { leadId, lead, activities, extras };
}

async function handleSection(
  section: AnalysisSection,
  req: { body?: Record<string, unknown> },
  res: import('express').Response,
  converse: ConverseFn,
): Promise<void> {
  const { leadId, lead, activities, extras } = readBody(req);
  if (!leadId) {
    res.status(400).json({ status: 'error', message: 'leadId is required' });
    return;
  }
  if (!lead) {
    res.status(400).json({
      status: 'error',
      message: 'lead payload is required (SPA should send lead + activities)',
    });
    return;
  }

  const result = await runAnalysisSection(
    section,
    leadId,
    lead,
    activities,
    converse,
    extras,
  );

  if (result.status === 'unavailable') {
    res.status(503).json({ status: 'unavailable', message: result.message });
    return;
  }

  res.status(200).json({ status: 'ok', section: result.section, data: result.data });
}

/**
 * AI analysis routes (T16 prompts/validator + T30 product endpoints).
 */
export function createAnalysisRouter(converse: ConverseFn = createBedrockConverse()) {
  const router = Router();
  router.use(requireSession);

  router.post('/v1/analysis/preview-input', (req, res) => {
    const leadId = String(req.body?.leadId ?? '').trim();
    if (!leadId) {
      res.status(400).json({ status: 'error', message: 'leadId is required' });
      return;
    }
    try {
      const input = buildModelInput(leadId, req.body?.lead, req.body?.activities);
      res.status(200).json({ status: 'ok', input });
    } catch (err) {
      console.error('[capstone-bff] preview-input failed:', err);
      res.status(500).json({ status: 'error', message: 'Could not build model input' });
    }
  });

  router.post('/v1/analysis/summary', (req, res) => {
    void handleSection('summary', req, res, converse);
  });

  router.post('/v1/analysis/risks', (req, res) => {
    void handleSection('risks', req, res, converse);
  });

  router.post('/v1/analysis/next-action', (req, res) => {
    void handleSection('next-action', req, res, converse);
  });

  router.post('/v1/analysis/_bedrock-ping', async (_req, res) => {
    try {
      const result = await converse(
        'Reply with exactly: ok',
        'Confirm the model is reachable.',
      );
      res.status(200).json({ status: 'ok', modelId: result.modelId, text: result.text });
    } catch (err) {
      console.error('[capstone-bff] bedrock ping failed:', err);
      res.status(503).json({ status: 'unavailable', message: AI_UNAVAILABLE_MESSAGE });
    }
  });

  return router;
}

export const analysisRouter = createAnalysisRouter();
