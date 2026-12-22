import type { NextFunction, Request, Response } from 'express';

/**
 * Requires an authenticated PlayClay session (HttpOnly cookie).
 * Returns 401 without inventing data (R5 / R23).
 */
export function requireSession(req: Request, res: Response, next: NextFunction): void {
  const session = req.session.playclay;
  if (!session?.cognitoToken || !session.organizationId) {
    res.status(401).json({
      status: 'error',
      message: 'Not signed in',
      authenticated: false,
    });
    return;
  }
  next();
}
