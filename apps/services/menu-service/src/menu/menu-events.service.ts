import { Injectable } from '@nestjs/common';
import { Subject } from 'rxjs';

export interface MenuEvent { type: 'item.soldout' | 'item.restocked' | 'item.updated' | 'price.changed' | 'stock.updated' | 'crowd.updated'; restaurantId: string; data: any; }

/** In-memory event bus feeding the Server-Sent-Events stream (real-time feature of M1). */
@Injectable()
export class MenuEventsService {
  readonly stream$ = new Subject<MenuEvent>();
  emit(e: MenuEvent) { this.stream$.next(e); }
}
