-- PortaPic Neon PostgreSQL Schema Migration
-- Creates bookings & custom_frames tables supporting full frontend booking flow

CREATE TABLE IF NOT EXISTS bookings (
  id SERIAL PRIMARY KEY,
  booking_code VARCHAR(32) UNIQUE NOT NULL,
  customer_name VARCHAR(120) NOT NULL,
  whatsapp_number VARCHAR(30) NOT NULL,
  event_name VARCHAR(150) NOT NULL,
  event_type VARCHAR(80),
  event_date DATE NOT NULL,
  event_location VARCHAR(255) NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  estimated_guests INTEGER,
  pic_contact VARCHAR(120),
  service_type VARCHAR(20) NOT NULL CHECK (service_type IN ('reguler', 'partnership')),
  package_category VARCHAR(20) CHECK (package_category IN ('unlimited', 'quota')),
  package_name VARCHAR(120),
  estimated_price INTEGER NOT NULL DEFAULT 0,
  selected_frames TEXT[] NOT NULL DEFAULT '{}',
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'rejected', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bookings_event_date_status
  ON bookings (event_date, status);

CREATE TABLE IF NOT EXISTS custom_frames (
  id SERIAL PRIMARY KEY,
  booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  theme_name VARCHAR(150),
  print_format VARCHAR(30),
  orientation VARCHAR(20),
  photo_count INTEGER,
  layout_arrangement VARCHAR(40),
  photo_ratio VARCHAR(20),
  photo_spacing VARCHAR(30),
  corner_radius VARCHAR(30),
  photo_border_style VARCHAR(30),
  background_color VARCHAR(30),
  font_style VARCHAR(40),
  logo_position VARCHAR(30),
  primary_text VARCHAR(120),
  secondary_text VARCHAR(160),
  frame_event_date VARCHAR(60),
  design_notes TEXT,
  desired_elements TEXT,
  ornaments TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_custom_frames_booking_id
  ON custom_frames (booking_id);
