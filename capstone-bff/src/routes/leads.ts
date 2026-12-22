import { Router } from 'express';
import { requireSession } from '../middleware/require-session.js';
import {
  activityBaseUrl,
  leadsBaseUrl,
  proxyPlayClayGet,
} from '../playclay/proxy-client.js';
import { PlayClayApiError } from '../playclay/types.js';

export const leadsRouter = Router();

leadsRouter.use(requireSession);

function sendProxyError(res: import('express').Response, err: unknown): void {
  if (err instanceof PlayClayApiError) {
    res.status(err.httpStatus ?? 502).json({
      status: 'error',
      message: err.message,
      statusCode: err.statusCode,
      statusDescription: err.message,
    });
    return;
  }
  console.error('[leads-proxy]', err);
  res.status(500).json({ status: 'error', message: 'Internal server error' });
}

/** GET /v1/leads — list leads for the session org */
leadsRouter.get('/v1/leads', async (req, res) => {
  const session = req.session.playclay!;
  const offset = String(req.query.offset ?? '0');
  const limit = String(req.query.limit ?? '30');

  try {
    const envelope = await proxyPlayClayGet(leadsBaseUrl(), {
      orgId: session.organizationId,
      offset,
      limit,
      includeTotal: 'true',
    }, session.cognitoToken);

    if (envelope.statusCode !== 1000) {
      res.status(502).json({
        status: 'error',
        message: envelope.statusDescription ?? 'Lead list failed',
        statusCode: envelope.statusCode,
        statusDescription: envelope.statusDescription,
      });
      return;
    }

    res.status(200).json(envelope);
  } catch (err) {
    sendProxyError(res, err);
  }
});

/** GET /v1/leads/:leadId — single lead */
leadsRouter.get('/v1/leads/:leadId', async (req, res) => {
  const session = req.session.playclay!;
  const leadId = String(req.params.leadId ?? '').trim();
  if (!leadId) {
    res.status(400).json({ status: 'error', message: 'leadId is required' });
    return;
  }

  try {
    const envelope = await proxyPlayClayGet(leadsBaseUrl(), {
      orgId: session.organizationId,
      leadId,
      offset: '0',
      limit: '1',
    }, session.cognitoToken);

    if (envelope.statusCode !== 1000) {
      res.status(502).json({
        status: 'error',
        message: envelope.statusDescription ?? 'Lead fetch failed',
        statusCode: envelope.statusCode,
        statusDescription: envelope.statusDescription,
      });
      return;
    }

    if (!envelope.records?.length) {
      res.status(404).json({
        status: 'error',
        message: 'Lead not found',
        statusCode: envelope.statusCode,
        statusDescription: 'Lead not found',
      });
      return;
    }

    res.status(200).json(envelope);
  } catch (err) {
    sendProxyError(res, err);
  }
});

/** GET /v1/activity?leadId= — activities for a lead */
leadsRouter.get('/v1/activity', async (req, res) => {
  const session = req.session.playclay!;
  const leadId = String(req.query.leadId ?? '').trim();
  if (!leadId) {
    res.status(400).json({ status: 'error', message: 'leadId is required' });
    return;
  }

  const offset = String(req.query.offset ?? '0');
  const limit = String(req.query.limit ?? '100');

  try {
    const envelope = await proxyPlayClayGet(activityBaseUrl(), {
      orgId: session.organizationId,
      leadId,
      offset,
      limit,
      includeTotal: 'true',
    }, session.cognitoToken);

    if (envelope.statusCode !== 1000) {
      res.status(502).json({
        status: 'error',
        message: envelope.statusDescription ?? 'Activity fetch failed',
        statusCode: envelope.statusCode,
        statusDescription: envelope.statusDescription,
      });
      return;
    }

    res.status(200).json(envelope);
  } catch (err) {
    sendProxyError(res, err);
  }
});
