// Owned by crew. Web push with VAPID keys from .env (VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT = "mailto:..." or https url).
// Without the keys push is off and everything else works. The `web-push` package is loaded only when needed.
import { Injectable, Logger } from '@nestjs/common';

export interface PushTarget { endpoint: string; p256dh: string; auth: string }
export type PushResult = 'ok' | 'gone' | 'error';

@Injectable()
export class PushSender {
  private readonly log = new Logger(PushSender.name);
  private lib: any = null;

  get enabled(): boolean { return !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT); }
  get publicKey(): string | null { return this.enabled ? process.env.VAPID_PUBLIC_KEY! : null; }

  private async webpush() {
    if (!this.lib) {
      const name = 'web-push'; // a variable, so a missing package is a runtime message and not a build error
      const m: any = await import(name);
      const lib = m.default ?? m;
      lib.setVapidDetails(process.env.VAPID_SUBJECT, process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
      this.lib = lib;
    }
    return this.lib;
  }

  /** 'gone' = the browser says this subscription no longer exists (404/410): the caller deletes it. */
  async send(t: PushTarget, payload: object): Promise<PushResult> {
    try {
      await (await this.webpush()).sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, JSON.stringify(payload), { TTL: 3600 });
      return 'ok';
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) return 'gone';
      this.log.warn(`Push failed: ${(e as Error).message}`);
      return 'error';
    }
  }
}
