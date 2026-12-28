/**
 * Better Auth verschickt den Link in einer Hintergrundaufgabe und meldet nicht zurück, ob die E-Mail rausging.
 * Bei einer Einladung wartet der Admin auf genau diese Antwort (US-05), also reichen wir sie hier weiter.
 */
const waiting = new Map<string, (sent: boolean) => void>();
const TIMEOUT_MS = 10_000;

export function waitForInvite(userId: string): Promise<boolean> {
  return new Promise((resolve) => {
    const done = (sent: boolean) => {
      clearTimeout(timer);
      waiting.delete(userId);
      resolve(sent);
    };
    const timer = setTimeout(() => done(false), TIMEOUT_MS);
    waiting.set(userId, done);
  });
}

export const reportInvite = (userId: string, sent: boolean) => waiting.get(userId)?.(sent);
