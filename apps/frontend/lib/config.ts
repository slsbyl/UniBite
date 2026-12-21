export const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';
/** WebSocket (order-service) and SSE (menu-service) connect directly to the service (no proxy in between). */
export const ORDER_WS = process.env.NEXT_PUBLIC_ORDER_WS_URL || 'http://localhost:4005';
export const MENU_SSE = process.env.NEXT_PUBLIC_MENU_URL || 'http://localhost:4003';
export const TZ = 'Africa/Cairo';
export const todayStr = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ });
