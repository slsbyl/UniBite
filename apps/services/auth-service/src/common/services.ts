const env = process.env;
/** Base URLs of the other microservices (set via environment variables when deployed). */
export const URLS = {
  auth: env.AUTH_SERVICE_URL || 'http://localhost:4001',
  restaurant: env.RESTAURANT_SERVICE_URL || 'http://localhost:4002',
  menu: env.MENU_SERVICE_URL || 'http://localhost:4003',
  cart: env.CART_SERVICE_URL || 'http://localhost:4004',
  order: env.ORDER_SERVICE_URL || 'http://localhost:4005',
  slot: env.SLOT_SERVICE_URL || 'http://localhost:4006',
  schedule: env.SCHEDULE_SERVICE_URL || 'http://localhost:4007',
  loyalty: env.LOYALTY_SERVICE_URL || 'http://localhost:4008',
  promotion: env.PROMOTION_SERVICE_URL || 'http://localhost:4009',
  notification: env.NOTIFICATION_SERVICE_URL || 'http://localhost:4010',
  review: env.REVIEW_SERVICE_URL || 'http://localhost:4011',
};
