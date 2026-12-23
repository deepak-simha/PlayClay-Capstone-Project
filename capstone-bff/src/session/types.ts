/**
 * Server-side session payload (never sent to the browser as JSON).
 * Bound to an HttpOnly cookie session id (ADR-13, NFR3).
 */
export interface CapstoneSessionData {
  cognitoToken: string;
  organizationId: string;
  userName: string;
}

declare module 'express-session' {
  interface SessionData {
    playclay?: CapstoneSessionData;
  }
}
