import { Router } from 'express';
import { loginToPlayClay } from '../playclay/login-client.js';
import { PlayClayApiError } from '../playclay/types.js';

export const authRouter = Router();

authRouter.post('/v1/auth/login', async (req, res) => {
  const userName = String(req.body?.userName ?? '').trim();
  const password = String(req.body?.password ?? '');
  const isEncrypted = Boolean(req.body?.isEncrypted ?? false);

  if (!userName || !password) {
    res.status(400).json({
      status: 'error',
      message: !userName ? 'User name is required' : 'Password is required',
    });
    return;
  }

  if (userName.length > 128 || password.length > 128) {
    res.status(400).json({
      status: 'error',
      message: userName.length > 128 ? 'User name is too long' : 'Password is too long',
    });
    return;
  }

  try {
    const result = await loginToPlayClay(userName, password, isEncrypted);
    req.session.playclay = {
      cognitoToken: result.cognitoToken,
      organizationId: result.organizationId,
      userName: result.userName,
    };

    // Never return cognitoToken to the browser (NFR3, US-14.AC3)
    res.status(200).json({
      status: 'ok',
      userName: result.userName,
      organizationId: result.organizationId,
    });
  } catch (err) {
    if (err instanceof PlayClayApiError) {
      res.status(err.httpStatus ?? 401).json({
        status: 'error',
        message: err.message,
        statusCode: err.statusCode,
      });
      return;
    }
    console.error('[auth/login]', err);
    res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
});

authRouter.post('/v1/auth/logout', (req, res) => {
  req.session.destroy((destroyErr) => {
    if (destroyErr) {
      console.error('[auth/logout]', destroyErr);
      res.status(500).json({ status: 'error', message: 'Could not end session' });
      return;
    }
    res.clearCookie('playclay.sid');
    res.status(200).json({ status: 'ok' });
  });
});

authRouter.get('/v1/auth/session', (req, res) => {
  const session = req.session.playclay;
  if (!session?.cognitoToken) {
    res.status(200).json({ authenticated: false });
    return;
  }
  res.status(200).json({
    authenticated: true,
    userName: session.userName,
    organizationId: session.organizationId,
  });
});
