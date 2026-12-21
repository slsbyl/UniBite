import { ConnectedSocket, MessageBody, OnGatewayConnection, SubscribeMessage, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import * as jwt from 'jsonwebtoken';

/**
 * REAL-TIME FEATURE (M2): WebSockets (Socket.IO, namespace /orders).
 * Client:  io(`${ORDER_URL}/orders`, { auth: { token } })  then  emit('join', 'order:<id>')
 * Rooms:   order:<orderId>   -> student tracking one order
 *          restaurant:<id>   -> restaurant dashboard (only that restaurant's staff / admin)
 *          group:<code>      -> members of a group cart
 * Events:  order:new | order:status | group:update
 */
@WebSocketGateway({ namespace: 'orders', cors: { origin: true } })
export class OrdersGateway implements OnGatewayConnection {
  @WebSocketServer() server: Server;

  handleConnection(client: Socket) {
    try {
      const token = (client.handshake.auth as any)?.token || client.handshake.query?.token;
      const p: any = jwt.verify(String(token), process.env.JWT_SECRET || 'dev-secret');
      client.data.user = { id: p.sub, role: p.role, restaurantId: p.restaurantId };
    } catch {
      client.emit('error', 'unauthorized');
      client.disconnect(true);
    }
  }

  @SubscribeMessage('join')
  join(@ConnectedSocket() client: Socket, @MessageBody() room: string) {
    const u = client.data.user;
    if (!u || typeof room !== 'string') return { ok: false };
    const [kind, id] = room.split(':');
    if (kind === 'restaurant' && !(u.role === 'admin' || (u.role === 'restaurant' && u.restaurantId === id))) return { ok: false, error: 'forbidden' };
    if (!['restaurant', 'order', 'group'].includes(kind)) return { ok: false };
    client.join(room);
    return { ok: true, room };
  }

  emitNew(order: any) { this.server.to(`restaurant:${order.restaurantId}`).emit('order:new', order); }
  emitStatus(order: any) {
    this.server.to(`order:${order.id || order._id}`).emit('order:status', order);
    this.server.to(`restaurant:${order.restaurantId}`).emit('order:status', order);
  }
  emitGroup(code: string, group: any) { this.server.to(`group:${code.toUpperCase()}`).emit('group:update', group); }
}
