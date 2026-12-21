const e = process.env;
/** public prefix -> target service */
export const ROUTES: Record<string, string> = {
  '/api/auth': e.AUTH_SERVICE_URL || 'http://localhost:4001',
  '/api/restaurants': e.RESTAURANT_SERVICE_URL || 'http://localhost:4002',
  '/api/menu': e.MENU_SERVICE_URL || 'http://localhost:4003',
  '/api/cart': e.CART_SERVICE_URL || 'http://localhost:4004',
  '/api/orders': e.ORDER_SERVICE_URL || 'http://localhost:4005',
  '/api/slots': e.SLOT_SERVICE_URL || 'http://localhost:4006',
  '/api/schedule': e.SCHEDULE_SERVICE_URL || 'http://localhost:4007',
  '/api/loyalty': e.LOYALTY_SERVICE_URL || 'http://localhost:4008',
  '/api/promotions': e.PROMOTION_SERVICE_URL || 'http://localhost:4009',
  '/api/notifications': e.NOTIFICATION_SERVICE_URL || 'http://localhost:4010',
  '/api/reviews': e.REVIEW_SERVICE_URL || 'http://localhost:4011',
};
