import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import session from 'express-session';
import { config } from './config.js';
import { analysisRouter } from './routes/analysis.js';
import { authRouter } from './routes/auth.js';
import { healthRouter } from './routes/health.js';
import { leadsRouter } from './routes/leads.js';
import './session/types.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    cors({
      origin(origin, callback) {
        // Allow non-browser clients (no Origin) and configured SPA origins
        if (!origin || config.corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error(`CORS blocked for origin: ${origin}`));
      },
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(
    session({
      name: 'playclay.sid',
      secret: config.sessionSecret,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        secure: config.nodeEnv === 'production',
        sameSite: config.nodeEnv === 'production' ? 'none' : 'lax',
        maxAge: 8 * 60 * 60 * 1000, // 8 hours
      },
    }),
  );

  app.use(healthRouter);
  app.use(authRouter);
  app.use(leadsRouter);
  app.use(analysisRouter);

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      const message = err instanceof Error ? err.message : 'Unexpected error';
      if (message.startsWith('CORS blocked')) {
        res.status(403).json({ status: 'error', message });
        return;
      }
      console.error('[capstone-bff]', message);
      res.status(500).json({ status: 'error', message: 'Internal server error' });
    },
  );

  return app;
}
