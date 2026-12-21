import { Controller, MessageEvent, Query, Sse } from '@nestjs/common';
import { Observable, interval, merge } from 'rxjs';
import { filter, map } from 'rxjs/operators';
import { MenuEventsService } from './menu-events.service';

/**
 * REAL-TIME FEATURE (M1): Server-Sent Events.
 * GET /menu/stream?restaurantId=...  -> text/event-stream
 * Events: item.soldout | item.restocked | stock.updated | price.changed | item.updated | crowd.updated
 * (No ResponseInterceptor here on purpose: an SSE stream must not be wrapped in JSON.)
 */
@Controller('menu')
export class MenuStreamController {
  constructor(private events: MenuEventsService) {}

  @Sse('stream')
  stream(@Query('restaurantId') restaurantId?: string): Observable<MessageEvent> {
    const events$ = this.events.stream$.pipe(
      filter((e) => !restaurantId || e.restaurantId === restaurantId),
      map((e) => ({ type: e.type, data: e }) as MessageEvent),
    );
    const heartbeat$ = interval(25000).pipe(map(() => ({ type: 'ping', data: { t: Date.now() } }) as MessageEvent));
    return merge(events$, heartbeat$);
  }
}
