module.exports = {
  // PortaPic owns 2 photobooth sets => max 2 bookable slots per day
  MAX_SLOTS_PER_DAY: 2,
  BUSINESS_TIMEZONE: 'Asia/Jakarta',

  // Event statuses that occupy a calendar slot
  ACTIVE_EVENT_STATUSES: ['pending', 'confirmed'],
  EVENT_STATUSES: ['pending', 'confirmed', 'completed', 'cancelled', 'rescheduled'],
  BUSINESS_MODELS: ['rental', 'profit_sharing'],
  CLIENT_TYPES: ['individual', 'organizer'],

  PAYMENT_TYPES: ['deposit', 'balance', 'extra_hour', 'transport'],
  PAYMENT_STATUSES: ['pending', 'verified', 'rejected'],
  CUSTOM_FRAME_PRINT_SIZES: ['2R', '4R', 'discuss'],

  TRANSPORT: {
    FREE_RADIUS_KM: 10,
    RATE_PER_KM: 5000,
  },
  DEPOSIT_RATE: 0.5,
  BALANCE_DUE_DAYS_BEFORE_EVENT: 2,

  PROFIT_SHARING_DEFAULTS: {
    session_price: 25000,
    share_percentage: 20.0,
    min_session_threshold: 50,
  },
};
