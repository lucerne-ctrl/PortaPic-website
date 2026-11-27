const calendarRepository = require('../repositories/calendarRepository');
const clientRepository = require('../repositories/clientRepository');
const eventRepository = require('../repositories/eventRepository');
const packageRepository = require('../repositories/packageRepository');
const frameTemplateRepository = require('../repositories/frameTemplateRepository');
const rentalBookingRepository = require('../repositories/rentalBookingRepository');
const profitSharingRepository = require('../repositories/profitSharingRepository');
const customFrameRepository = require('../repositories/customFrameRepository');
const pricingService = require('./pricingService');
const { withTransaction } = require('../utils/transaction');
const { badRequest, conflict } = require('../utils/httpError');
const { createValidator, isPlainObject, isBlank } = require('../utils/validators');
const {
  isValidDateString,
  isValidTimeString,
  normalizeTime,
  todayInBusinessTz,
} = require('../utils/dates');
const {
  MAX_SLOTS_PER_DAY,
  BUSINESS_MODELS,
  CLIENT_TYPES,
  CUSTOM_FRAME_PRINT_SIZES,
  PROFIT_SHARING_DEFAULTS,
} = require('../config/constants');

const WHATSAPP_RE = /^\+?\d{8,15}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateBookingPayload(payload) {
  const body = isPlainObject(payload) ? payload : {};
  const v = createValidator();

  if (!isPlainObject(body.client)) v.add('client', 'client object is required');
  if (!isPlainObject(body.event)) v.add('event', 'event object is required');
  v.assert('Invalid booking payload');

  const c = body.client;
  const e = body.event;

  // ---- client ----
  const whatsappRaw = v.requiredString(c.whatsapp_number, 'client.whatsapp_number', { max: 30 });
  const whatsapp = whatsappRaw ? whatsappRaw.replace(/[\s\-().]/g, '') : undefined;
  if (whatsapp && !WHATSAPP_RE.test(whatsapp)) {
    v.add('client.whatsapp_number', 'client.whatsapp_number must be a valid phone number (8-15 digits)');
  }
  const email = v.optionalString(c.email, 'client.email', { max: 255 });
  if (email && !EMAIL_RE.test(email)) v.add('client.email', 'client.email must be a valid email');

  // ---- event ----
  const businessModel = v.oneOf(e.business_model, 'event.business_model', BUSINESS_MODELS);

  const client = {
    full_name: v.requiredString(c.full_name, 'client.full_name'),
    whatsapp_number: whatsapp,
    email,
    organization_name: v.optionalString(c.organization_name, 'client.organization_name'),
    client_type: v.oneOf(c.client_type, 'client.client_type', CLIENT_TYPES, {
      required: false,
      defaultValue: businessModel === 'profit_sharing' ? 'organizer' : 'individual',
    }),
  };

  const eventDate = e.event_date;
  if (isBlank(eventDate)) v.add('event.event_date', 'event.event_date is required');
  else if (!isValidDateString(eventDate)) v.add('event.event_date', 'event.event_date must be YYYY-MM-DD');
  else if (eventDate < todayInBusinessTz()) v.add('event.event_date', 'event.event_date cannot be in the past');

  let startTime;
  let endTime;
  if (isBlank(e.start_time)) v.add('event.start_time', 'event.start_time is required');
  else if (!isValidTimeString(e.start_time)) v.add('event.start_time', 'event.start_time must be HH:MM');
  else startTime = normalizeTime(e.start_time);

  if (isBlank(e.end_time)) v.add('event.end_time', 'event.end_time is required');
  else if (!isValidTimeString(e.end_time)) v.add('event.end_time', 'event.end_time must be HH:MM');
  else endTime = normalizeTime(e.end_time);

  if (startTime && endTime && endTime <= startTime) {
    v.add('event.end_time', 'event.end_time must be after event.start_time');
  }

  if (e.agreed_to_terms !== true) {
    v.add('event.agreed_to_terms', 'event.agreed_to_terms must be true');
  }

  const event = {
    event_name: v.requiredString(e.event_name, 'event.event_name'),
    event_type: v.optionalString(e.event_type, 'event.event_type', { max: 100 }),
    event_date: eventDate,
    start_time: startTime,
    end_time: endTime,
    location_name: v.requiredString(e.location_name, 'event.location_name'),
    maps_link: v.optionalString(e.maps_link, 'event.maps_link', { max: 2000 }),
    distance_km: v.optionalNumber(e.distance_km, 'event.distance_km', { min: 0, max: 1000 }),
    estimated_guests: v.optionalNumber(e.estimated_guests, 'event.estimated_guests', {
      min: 0,
      max: 100000,
      integer: true,
    }),
    additional_notes: v.optionalString(e.additional_notes, 'event.additional_notes', { max: 5000 }),
    business_model: businessModel,
    agreed_to_terms: true,
  };

  // ---- rental details ----
  let rental = null;
  if (businessModel === 'rental') {
    const r = isPlainObject(body.rental) ? body.rental : {};
    const packageId = v.optionalNumber(r.package_id ?? body.package_id, 'rental.package_id', {
      min: 1,
      integer: true,
    });
    if (packageId === null) v.add('rental.package_id', 'rental.package_id is required for rental bookings');
    rental = {
      package_id: packageId,
      extra_hours:
        v.optionalNumber(r.extra_hours ?? body.extra_hours, 'rental.extra_hours', {
          min: 0,
          max: 24,
          integer: true,
        }) ?? 0,
    };
  }

  // ---- frame templates ----
  let templateIds = [];
  if (!isBlank(body.template_ids)) {
    if (!Array.isArray(body.template_ids)) {
      v.add('template_ids', 'template_ids must be an array of template IDs');
    } else if (!body.template_ids.every((id) => Number.isInteger(Number(id)) && Number(id) > 0)) {
      v.add('template_ids', 'template_ids must contain positive integer IDs');
    } else {
      templateIds = [...new Set(body.template_ids.map(Number))];
      if (templateIds.length > 10) v.add('template_ids', 'template_ids must have at most 10 items');
    }
  }

  // ---- custom frame ----
  let customFrame = null;
  if (!isBlank(body.custom_frame)) {
    if (!isPlainObject(body.custom_frame)) {
      v.add('custom_frame', 'custom_frame must be an object');
    } else {
      const f = body.custom_frame;
      customFrame = {
        frame_theme: v.requiredString(f.frame_theme, 'custom_frame.frame_theme'),
        print_size: v.oneOf(f.print_size, 'custom_frame.print_size', CUSTOM_FRAME_PRINT_SIZES, {
          required: false,
          defaultValue: 'discuss',
        }),
        reference_image_urls: v.optionalStringArray(f.reference_image_urls, 'custom_frame.reference_image_urls', {
          maxItems: 10,
          urls: true,
        }),
        desired_elements: v.optionalString(f.desired_elements, 'custom_frame.desired_elements', { max: 5000 }),
        ornaments: v.optionalString(f.ornaments, 'custom_frame.ornaments', { max: 5000 }),
        color_palette: v.optionalStringArray(f.color_palette, 'custom_frame.color_palette', {
          maxItems: 12,
          maxLength: 50,
        }),
        design_notes: v.optionalString(f.design_notes, 'custom_frame.design_notes', { max: 5000 }),
      };
    }
  }

  v.assert('Invalid booking payload');
  return { client, event, rental, templateIds, customFrame };
}

async function generateBookingCode(eventDate, db) {
  // Format: PP-YYYYMMDD-XXX (event date + per-date sequence).
  // Safe under concurrency because the caller holds the advisory lock for this event_date.
  const prefix = `PP-${eventDate.replace(/-/g, '')}-`;
  const maxSeq = await eventRepository.getMaxBookingSequence(prefix, db);
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

/**
 * Core booking logic. Must run with a client that is already inside a transaction.
 */
async function createBookingInTransaction(input, db) {
  const { client, event, rental, templateIds, customFrame } = input;

  // 1. Slot availability (serialized per date)
  await calendarRepository.lockDate(event.event_date, db);
  const usage = await calendarRepository.getUsedSlotsForDate(event.event_date, {}, db);
  if (usage.usedSlots >= MAX_SLOTS_PER_DAY) {
    throw conflict('Tanggal yang dipilih sudah penuh. Silakan pilih tanggal lain.', {
      date: event.event_date,
      used_slots: Math.min(usage.usedSlots, MAX_SLOTS_PER_DAY),
      remaining_slots: 0,
    });
  }

  // 2. Reference data validation
  let pkg = null;
  if (rental) {
    pkg = await packageRepository.findActiveById(rental.package_id, db);
    if (!pkg) throw badRequest('Selected package was not found or is inactive', { package_id: rental.package_id });
  }

  let templates = [];
  if (templateIds.length) {
    templates = await frameTemplateRepository.findActiveByIds(templateIds, db);
    if (templates.length !== templateIds.length) {
      const found = new Set(templates.map((t) => t.id));
      throw badRequest('One or more frame templates were not found or are inactive', {
        invalid_template_ids: templateIds.filter((id) => !found.has(id)),
      });
    }
  }

  // 3. Client + event
  const createdClient = await clientRepository.create(client, db);
  const bookingCode = await generateBookingCode(event.event_date, db);
  const createdEvent = await eventRepository.create(
    { ...event, booking_code: bookingCode, client_id: createdClient.id },
    db
  );

  // 4/5. Business-model specific records
  let pricing;
  if (event.business_model === 'rental') {
    const calc = pricingService.calculateRentalPricing({
      pkg,
      extraHours: rental.extra_hours,
      distanceKm: event.distance_km,
      eventDate: event.event_date,
    });
    const rentalRow = await rentalBookingRepository.create(
      {
        event_id: createdEvent.id,
        package_id: pkg.id,
        package_price_snapshot: calc.package_price,
        extra_hours: calc.extra_hours,
        extra_hours_fee: calc.extra_hours_fee,
        transport_fee: calc.transport_fee,
        discount_amount: calc.discount_amount,
        total_amount: calc.total_amount,
        deposit_required: calc.deposit_required,
        balance_due_date: calc.balance_due_date,
      },
      db
    );
    pricing = {
      business_model: 'rental',
      currency: 'IDR',
      package: {
        id: pkg.id,
        package_name: pkg.package_name,
        pricing_type: pkg.pricing_type,
        duration_hours: pkg.duration_hours,
        print_quota_sheets: pkg.print_quota_sheets,
      },
      ...calc,
      payment_status: rentalRow.payment_status,
    };
  } else {
    const transportFee = pricingService.calculateTransportFee(event.distance_km);
    const agreement = await profitSharingRepository.create(
      { event_id: createdEvent.id, ...PROFIT_SHARING_DEFAULTS, transport_fee: transportFee },
      db
    );
    pricing = {
      business_model: 'profit_sharing',
      currency: 'IDR',
      session_price: agreement.session_price,
      share_percentage: agreement.share_percentage,
      min_session_threshold: agreement.min_session_threshold,
      distance_km: Number(event.distance_km) || 0,
      transport_fee: agreement.transport_fee,
      mou_status: agreement.mou_status,
    };
  }

  // 6. Frame templates
  if (templateIds.length) {
    await frameTemplateRepository.attachToEvent(createdEvent.id, templateIds, db);
  }

  // 7. Custom frame
  let customFrameRow = null;
  if (customFrame) {
    customFrameRow = await customFrameRepository.create({ event_id: createdEvent.id, ...customFrame }, db);
  }

  return {
    booking_code: createdEvent.booking_code,
    event: {
      booking_code: createdEvent.booking_code,
      event_name: createdEvent.event_name,
      event_type: createdEvent.event_type,
      event_date: createdEvent.event_date,
      start_time: createdEvent.start_time,
      end_time: createdEvent.end_time,
      location_name: createdEvent.location_name,
      business_model: createdEvent.business_model,
      status: createdEvent.status,
      client: {
        full_name: createdClient.full_name,
        whatsapp_number: createdClient.whatsapp_number,
        email: createdClient.email,
      },
    },
    pricing,
    frame_templates: templates.map((t) => ({ id: t.id, template_code: t.template_code, template_name: t.template_name })),
    custom_frame_request: customFrameRow,
    availability: {
      date: event.event_date,
      remaining_slots_after_booking: Math.max(0, MAX_SLOTS_PER_DAY - usage.usedSlots - 1),
    },
  };
}

async function createBooking(payload) {
  const input = validateBookingPayload(payload);
  return withTransaction((db) => createBookingInTransaction(input, db));
}

module.exports = {
  createBooking,
  validateBookingPayload,
  createBookingInTransaction,
};
