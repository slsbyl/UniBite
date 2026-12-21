import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import { createHmac } from 'crypto';

/**
 * Sends signed webhooks (HMAC-SHA256) with exponential-backoff retries.
 * Receiver: loyalty-service (M4) verifies the signature and de-duplicates on X-Event-Id.
 */
@Injectable()
export class WebhookClient {
  private readonly logger = new Logger(WebhookClient.name);

  async send(url: string, event: string, eventId: string, payload: any) {
    const body = JSON.stringify({ event, ...payload });
    const signature = 'sha256=' + createHmac('sha256', process.env.WEBHOOK_SECRET || 'dev-webhook-secret').update(body).digest('hex');
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await axios.post(url, body, {
          timeout: 5000,
          headers: { 'Content-Type': 'application/json', 'X-Signature': signature, 'X-Event-Id': eventId, 'X-Event-Type': event },
        });
        return true;
      } catch (e: any) {
        this.logger.warn(`Webhook ${event} attempt ${attempt + 1} failed: ${e?.message}`);
        await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
      }
    }
    return false;
  }
}
