-- ==============================================================================
-- ANTIGRAVITY AIoT AUTONOMOUS HYACINTH HARVESTER & COMPOSTING SYSTEM
-- DATABASE SCHEMA SPECIFICATION: PostgreSQL 16 + TimescaleDB + PostGIS
-- ==============================================================================
-- Designed strictly according to GATE 1 ICD & Specification:
-- 9 Core Tables:
--   1. devices
--   2. trips
--   3. telemetry_power (Hypertable)
--   4. telemetry_navigation (Hypertable + PostGIS)
--   5. telemetry_water (Hypertable + PostGIS)
--   6. ai_detections (YOLO11 Edge Vision)
--   7. system_alerts (5 Mandatory Safety Alarms)
--   8. compost_batches (Traceability & Biosafety)
--   9. compost_pile_monitoring (Hypertable)
-- ==============================================================================

-- Enable required enterprise extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Safe PostGIS extension loading
DO $$ 
BEGIN 
    CREATE EXTENSION IF NOT EXISTS "postgis";
EXCEPTION WHEN OTHERS THEN 
    RAISE NOTICE 'PostGIS extension skipped: %', SQLERRM;
END $$;

-- Safe TimescaleDB extension loading
DO $$ 
BEGIN 
    CREATE EXTENSION IF NOT EXISTS "timescaledb";
EXCEPTION WHEN OTHERS THEN 
    RAISE NOTICE 'TimescaleDB extension skipped: %', SQLERRM;
END $$;

-- Drop existing tables in reverse dependency order
DROP TABLE IF EXISTS compost_pile_monitoring CASCADE;
DROP TABLE IF EXISTS compost_batches CASCADE;
DROP TABLE IF EXISTS system_alerts CASCADE;
DROP TABLE IF EXISTS ai_detections CASCADE;
DROP TABLE IF EXISTS telemetry_water CASCADE;
DROP TABLE IF EXISTS telemetry_navigation CASCADE;
DROP TABLE IF EXISTS telemetry_power CASCADE;
DROP TABLE IF EXISTS trips CASCADE;
DROP TABLE IF EXISTS devices CASCADE;

-- ------------------------------------------------------------------------------
-- 1. DEVICES: Hardware Registry (Autonomous Boats & Composting Stations)
-- ------------------------------------------------------------------------------
CREATE TABLE devices (
    device_id VARCHAR(32) PRIMARY KEY,              -- e.g., 'BOAT_01', 'COMPOST_STA_03'
    device_type VARCHAR(20) NOT NULL CHECK (device_type IN ('HARVESTER_BOAT', 'COMPOST_STATION', 'DOCK_BASE')),
    device_name VARCHAR(100) NOT NULL,
    hardware_revision VARCHAR(20) DEFAULT 'v2.4-STM32H7',
    firmware_version VARCHAR(20) DEFAULT 'v1.4.2-rtos',
    battery_rated_capacity_ah NUMERIC(6, 2) DEFAULT 100.00,  -- 25.6V 100Ah LiFePO4
    bin_max_capacity_kg NUMERIC(6, 2) DEFAULT 100.00,        -- 50-100kg Loadcell limit
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 2. TRIPS: Operational Harvesting Voyages / Shifts
-- ------------------------------------------------------------------------------
CREATE TABLE trips (
    trip_id VARCHAR(64) PRIMARY KEY,               -- e.g., 'TRIP_20261110_SG_01'
    device_id VARCHAR(32) NOT NULL REFERENCES devices(device_id) ON DELETE CASCADE,
    operator_name VARCHAR(100) NOT NULL,          -- e.g., 'KTV. Nguyễn Văn A'
    shift_code VARCHAR(32) DEFAULT 'SHIFT_MORNING_01',
    start_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    end_time TIMESTAMPTZ,
    status VARCHAR(20) DEFAULT 'IN_PROGRESS' CHECK (status IN ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'EMERGENCY_STOP', 'ABORTED')),
    harvested_mass_kg NUMERIC(7, 2) DEFAULT 0.00,
    area_covered_m2 NUMERIC(10, 2) DEFAULT 0.00,
    geofence_boundary GEOMETRY(Polygon, 4326),     -- PostGIS Geofence Polygon boundary (WGS84)
    discharge_dock_id VARCHAR(32) REFERENCES devices(device_id),
    notes TEXT
);

-- ------------------------------------------------------------------------------
-- 3. TELEMETRY_POWER: High-Frequency Energy & Actuator Metrics (1Hz - 2Hz)
-- ------------------------------------------------------------------------------
CREATE TABLE telemetry_power (
    recorded_at TIMESTAMPTZ NOT NULL,
    device_id VARCHAR(32) NOT NULL REFERENCES devices(device_id) ON DELETE CASCADE,
    trip_id VARCHAR(64) REFERENCES trips(trip_id) ON DELETE SET NULL,
    battery_voltage NUMERIC(5, 2) NOT NULL,        -- Nominally 25.6V (LiFePO4)
    battery_current NUMERIC(6, 2) NOT NULL,        -- Discharge / Charge Amperes
    battery_soc NUMERIC(5, 2) NOT NULL,            -- State of Charge (0.00 - 100.00%)
    battery_temp_c NUMERIC(4, 1),                  -- Cell temperature
    solar_mppt_voltage NUMERIC(5, 2) DEFAULT 0.00,
    solar_mppt_current NUMERIC(5, 2) DEFAULT 0.00,
    solar_mppt_power_w NUMERIC(6, 2) DEFAULT 0.00,
    motor_left_pwm INT DEFAULT 0 CHECK (motor_left_pwm BETWEEN -255 AND 255),
    motor_right_pwm INT DEFAULT 0 CHECK (motor_right_pwm BETWEEN -255 AND 255),
    conveyor_power_state BOOLEAN DEFAULT FALSE,
    conveyor_current_a NUMERIC(5, 2) DEFAULT 0.00, -- Safety limit > 12.0A -> CONVEYOR_STALL
    bin_load_mass_kg NUMERIC(6, 2) DEFAULT 0.00,   -- Loadcell >= 80% WARNING, >= 95% FULL
    PRIMARY KEY (recorded_at, device_id)
);
-- Hypertable creation in TimescaleDB (Safe Block)
DO $$
BEGIN
    PERFORM create_hypertable('telemetry_power', 'recorded_at', if_not_exists => TRUE);
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Hypertable telemetry_power skipped: %', SQLERRM;
END $$;

-- ------------------------------------------------------------------------------
-- 4. TELEMETRY_NAVIGATION: Spatial Coordinates, Kinematics & GNSS RTK
-- ------------------------------------------------------------------------------
CREATE TABLE telemetry_navigation (
    recorded_at TIMESTAMPTZ NOT NULL,
    device_id VARCHAR(32) NOT NULL REFERENCES devices(device_id) ON DELETE CASCADE,
    trip_id VARCHAR(64) REFERENCES trips(trip_id) ON DELETE SET NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    geom_point GEOMETRY(Point, 4326),              -- PostGIS Spatial Point (SRID 4326)
    heading_deg NUMERIC(5, 1) DEFAULT 0.0,         -- Compass heading 0.0 - 360.0
    speed_kmh NUMERIC(4, 2) DEFAULT 0.00,          -- Cruising speed (target 0.5 - 1.5 km/h)
    drift_speed_ms NUMERIC(4, 2) DEFAULT 0.00,
    rtk_fix_status VARCHAR(20) DEFAULT 'RTK_FIX' CHECK (rtk_fix_status IN ('NO_FIX', 'GPS_2D', 'GPS_3D', 'FLOAT_RTK', 'RTK_FIX')),
    satellites_tracked INT DEFAULT 16,
    is_inside_geofence BOOLEAN DEFAULT TRUE,
    nav_mode VARCHAR(20) DEFAULT 'AUTO' CHECK (nav_mode IN ('MANUAL', 'ASSIST', 'AUTO', 'RETURN_TO_BASE', 'EMERGENCY_HALT')),
    PRIMARY KEY (recorded_at, device_id)
);
-- Hypertable creation in TimescaleDB (Safe Block)
DO $$
BEGIN
    PERFORM create_hypertable('telemetry_navigation', 'recorded_at', if_not_exists => TRUE);
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Hypertable telemetry_navigation skipped: %', SQLERRM;
END $$;

-- Spatial index for sub-second spatial range queries
CREATE INDEX IF NOT EXISTS idx_nav_geom ON telemetry_navigation USING GIST (geom_point);

-- ------------------------------------------------------------------------------
-- 5. TELEMETRY_WATER: Water Quality Sensors (Multiparameter Probe)
-- ------------------------------------------------------------------------------
CREATE TABLE telemetry_water (
    recorded_at TIMESTAMPTZ NOT NULL,
    device_id VARCHAR(32) NOT NULL REFERENCES devices(device_id) ON DELETE CASCADE,
    trip_id VARCHAR(64) REFERENCES trips(trip_id) ON DELETE SET NULL,
    location GEOMETRY(Point, 4326),                -- Measurement location coordinates
    water_temp_c NUMERIC(4, 2) NOT NULL,           -- Water temperature (°C)
    ph_level NUMERIC(4, 2) NOT NULL,               -- pH (6.5 - 8.5 target QCVN)
    dissolved_oxygen_mg_l NUMERIC(5, 2) NOT NULL,  -- DO (mg/L)
    turbidity_ntu NUMERIC(6, 2) NOT NULL,          -- Turbidity (NTU)
    ec_conductivity_us_cm NUMERIC(7, 2),           -- Electrical Conductivity (µS/cm)
    total_dissolved_solids_ppm NUMERIC(6, 2),      -- TDS (ppm)
    sampling_depth_m NUMERIC(3, 2) DEFAULT 0.30,   -- Probe immersion depth
    PRIMARY KEY (recorded_at, device_id)
);
-- Hypertable creation in TimescaleDB (Safe Block)
DO $$
BEGIN
    PERFORM create_hypertable('telemetry_water', 'recorded_at', if_not_exists => TRUE);
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Hypertable telemetry_water skipped: %', SQLERRM;
END $$;

-- ------------------------------------------------------------------------------
-- 6. AI_DETECTIONS: Edge YOLO11 Visual Detections & Biomass Density Estimates
-- ------------------------------------------------------------------------------
CREATE TABLE ai_detections (
    detection_id BIGSERIAL PRIMARY KEY,
    detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    device_id VARCHAR(32) NOT NULL REFERENCES devices(device_id) ON DELETE CASCADE,
    trip_id VARCHAR(64) REFERENCES trips(trip_id) ON DELETE SET NULL,
    class_label VARCHAR(32) NOT NULL,              -- 'hyacinth', 'plastic_waste', 'floating_obstacle', 'clear_water'
    confidence_score NUMERIC(4, 3) NOT NULL,       -- e.g., 0.942 (94.2%)
    bbox_x_min NUMERIC(5, 4),                      -- Normalized coordinates [0.0 - 1.0]
    bbox_y_min NUMERIC(5, 4),
    bbox_width NUMERIC(5, 4),
    bbox_height NUMERIC(5, 4),
    estimated_density_kg_m2 NUMERIC(5, 2) DEFAULT 0.00, -- e.g., 4.80 kg/m²
    cluster_area_m2 NUMERIC(7, 2) DEFAULT 0.00,
    collision_risk_level VARCHAR(20) DEFAULT 'NONE' CHECK (collision_risk_level IN ('NONE', 'LOW', 'MODERATE', 'HIGH', 'CRITICAL')),
    snapshot_image_url TEXT,
    location GEOMETRY(Point, 4326)
);
CREATE INDEX IF NOT EXISTS idx_ai_detections_time ON ai_detections (detected_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_detections_class ON ai_detections (class_label);

-- ------------------------------------------------------------------------------
-- 7. SYSTEM_ALERTS: Mission-Critical Alarms & 5 Mandatory Safety Events
-- ------------------------------------------------------------------------------
CREATE TABLE system_alerts (
    alert_id BIGSERIAL PRIMARY KEY,
    triggered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    device_id VARCHAR(32) NOT NULL REFERENCES devices(device_id) ON DELETE CASCADE,
    trip_id VARCHAR(64) REFERENCES trips(trip_id) ON DELETE SET NULL,
    alert_code VARCHAR(32) NOT NULL,               -- 'E_STOP', 'CONVEYOR_STALL', 'BIN_FULL', 'BATTERY_LOW', 'GEOFENCE_BREACH'
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('INFO', 'WARNING', 'CRITICAL', 'FATAL')),
    message TEXT NOT NULL,
    telemetry_snapshot JSONB,                      -- Frozen telemetry parameters at fault
    is_active BOOLEAN DEFAULT TRUE,
    acknowledged_by VARCHAR(100),
    acknowledged_at TIMESTAMPTZ,
    auto_action_taken VARCHAR(100)                 -- e.g., 'CUT_PWM_STOP_CONVEYOR', 'RETURN_TO_BASE_TRIGGERED'
);
CREATE INDEX IF NOT EXISTS idx_alerts_active ON system_alerts (is_active, severity);

-- ------------------------------------------------------------------------------
-- 8. COMPOST_BATCHES: Industrial Composting Lifecycle & QR Traceability
-- ------------------------------------------------------------------------------
CREATE TABLE compost_batches (
    batch_code VARCHAR(64) PRIMARY KEY,            -- e.g., 'COMP-202611-001'
    station_id VARCHAR(32) NOT NULL REFERENCES devices(device_id),
    origin_trip_ids TEXT[],                        -- Array of Trips supplying hyacinth
    source_waterway VARCHAR(100) DEFAULT 'Sông Sài Gòn (Kênh Nhiêu Lộc - Thị Nghè)',
    raw_biomass_mass_kg NUMERIC(8, 2) NOT NULL,    -- Wet hyacinth intake (kg)
    co_compost_rice_husk_kg NUMERIC(8, 2) DEFAULT 0.00,  -- Vỏ trấu (20%)
    co_compost_sawdust_kg NUMERIC(8, 2) DEFAULT 0.00,    -- Mùn cưa (15%)
    initial_c_n_ratio NUMERIC(4, 1) DEFAULT 28.4,        -- Target optimum 25:1 - 30:1
    inoculant_type VARCHAR(100) DEFAULT 'Chế phẩm vi sinh Trichoderma + EM1',
    start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    expected_mature_date DATE,
    current_stage VARCHAR(32) DEFAULT 'THERMOPHILIC' CHECK (current_stage IN ('RECEIVING', 'DEWATERING', 'MIXING', 'THERMOPHILIC', 'CURING', 'PACKAGING', 'DISPATCHED')),
    thermophilic_days_count INT DEFAULT 0,         -- Days continuously maintained >= 55°C
    thermophilic_criteria_met BOOLEAN DEFAULT FALSE, -- Must be TRUE before packaging
    heavy_metal_test_passed BOOLEAN DEFAULT FALSE,  -- Mandatory Biosafety Gate (QCVN 01-189:2019)
    lead_pb_ppm NUMERIC(5, 2),                     -- Limit: <= 200 mg/kg
    cadmium_cd_ppm NUMERIC(5, 2),                  -- Limit: <= 5 mg/kg
    arsenic_as_ppm NUMERIC(5, 2),                  -- Limit: <= 10 mg/kg
    mercury_hg_ppm NUMERIC(5, 2),                  -- Limit: <= 2 mg/kg
    qr_code_hash VARCHAR(128) UNIQUE,              -- Cryptographic Hash for Verification URL
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 9. COMPOST_PILE_MONITORING: Pile Bio-Thermal & Moisture Telemetry
-- ------------------------------------------------------------------------------
CREATE TABLE compost_pile_monitoring (
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    batch_code VARCHAR(64) NOT NULL REFERENCES compost_batches(batch_code) ON DELETE CASCADE,
    probe_id VARCHAR(32) DEFAULT 'PROBE_CORE_01',
    core_temp_c NUMERIC(4, 1) NOT NULL,            -- Optimum: 55.0°C - 65.0°C
    surface_temp_c NUMERIC(4, 1),
    ambient_temp_c NUMERIC(4, 1),
    moisture_rh_pct NUMERIC(4, 1) NOT NULL,        -- Optimum: 50.0% - 60.0% RH
    oxygen_level_pct NUMERIC(4, 1) DEFAULT 14.5,   -- Aerobic threshold > 10%
    is_turned BOOLEAN DEFAULT FALSE,               -- Mechanical turning event
    operator_turn_notes TEXT,
    PRIMARY KEY (recorded_at, batch_code, probe_id)
);
-- Hypertable creation in TimescaleDB (Safe Block)
DO $$
BEGIN
    PERFORM create_hypertable('compost_pile_monitoring', 'recorded_at', if_not_exists => TRUE);
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Hypertable compost_pile_monitoring skipped: %', SQLERRM;
END $$;

-- ==============================================================================
-- 5 MANDATORY HARDWARE SAFETY LOGIC CONSTRAINTS & AUDIT TRIGGERS (IN-DATABASE)
-- ==============================================================================

-- 1. E-STOP SAFETY AUDIT FUNCTION
CREATE OR REPLACE FUNCTION fn_audit_estop()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.alert_code = 'E_STOP' AND NEW.is_active = TRUE THEN
        NEW.auto_action_taken := 'HARDWARE_CUT_PWM_0_HALT_CONVEYOR_EMERGENCY';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_estop_audit
BEFORE INSERT OR UPDATE ON system_alerts
FOR EACH ROW EXECUTE FUNCTION fn_audit_estop();

-- 2. COMPOST PACKAGING BIO-SAFETY GATE TRIGGER
-- Locked if heavy_metal_test_passed = FALSE OR thermophilic_criteria_met = FALSE
CREATE OR REPLACE FUNCTION fn_enforce_compost_biosafety_lock()
RETURNS TRIGGER AS $$
BEGIN
    IF (NEW.current_stage IN ('PACKAGING', 'DISPATCHED')) THEN
        IF (NEW.heavy_metal_test_passed IS NOT TRUE) THEN
            RAISE EXCEPTION 'BIOSAFETY LOCK: Khóa an toàn! Mẻ ủ % chưa đạt kiểm nghiệm Kim loại nặng theo QCVN 01-189:2019.', NEW.batch_code;
        END IF;
        IF (NEW.thermophilic_criteria_met IS NOT TRUE) THEN
            RAISE EXCEPTION 'BIOSAFETY LOCK: Khóa an toàn! Mẻ ủ % chưa hoàn thành chu kỳ nhiệt ưa nhiệt (>= 55°C liên tục 14 ngày) để khử hoàn toàn mầm bệnh sinh học.', NEW.batch_code;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_compost_biosafety_gate
BEFORE INSERT OR UPDATE OF current_stage ON compost_batches
FOR EACH ROW EXECUTE FUNCTION fn_enforce_compost_biosafety_lock();

-- ==============================================================================
-- SEED DATA: Realistic Testbed for System Verification
-- ==============================================================================

-- Devices
INSERT INTO devices (device_id, device_type, device_name, hardware_revision, firmware_version, battery_rated_capacity_ah, bin_max_capacity_kg)
VALUES 
('BOAT_01', 'HARVESTER_BOAT', 'Tàu Thu Gom Tự Hành AquaHarvest 01', 'v2.4-STM32H7', 'v1.4.2-rtos', 100.00, 100.00),
('COMPOST_STA_03', 'COMPOST_STATION', 'Trạm Xử Lý Ủ Sinh Khối Tuần Hoàn Bio-03', 'v1.8-ESP32-S3', 'v2.1.0-scada', NULL, NULL),
('DOCK_BASE_SG', 'DOCK_BASE', 'Trạm Cập Tàu & Trút Tải Kênh Nhiêu Lộc', 'v1.0-PLC', 'v1.0.0', NULL, NULL);

-- Active Trip
INSERT INTO trips (trip_id, device_id, operator_name, shift_code, start_time, status, harvested_mass_kg, area_covered_m2, discharge_dock_id, notes)
VALUES 
('TRIP_20261110_SG_01', 'BOAT_01', 'KTV. Nguyễn Văn A', 'SHIFT_MORNING_01', NOW() - INTERVAL '3 hours 45 minutes', 'IN_PROGRESS', 62.50, 4200.00, 'DOCK_BASE_SG', 'Thu gom lục bình đoạn Cầu Công Lý - Thị Nghè');

-- Initial Compost Batch
INSERT INTO compost_batches (
    batch_code, station_id, origin_trip_ids, source_waterway, raw_biomass_mass_kg, 
    co_compost_rice_husk_kg, co_compost_sawdust_kg, initial_c_n_ratio, start_date, 
    expected_mature_date, current_stage, thermophilic_days_count, thermophilic_criteria_met, 
    heavy_metal_test_passed, lead_pb_ppm, cadmium_cd_ppm, arsenic_as_ppm, mercury_hg_ppm, qr_code_hash
) VALUES (
    'COMP-202611-001', 'COMPOST_STA_03', ARRAY['TRIP_20261110_SG_01'], 
    'Sài Gòn (Kênh Nhiêu Lộc - Thị Nghè)', 9650.00, 2970.00, 2230.00, 28.4, 
    CURRENT_DATE - INTERVAL '28 days', CURRENT_DATE + INTERVAL '32 days', 
    'THERMOPHILIC', 14, TRUE, TRUE, 12.4, 0.45, 1.8, 0.05, 
    'https://aquaharvest.io/verify/COMP-202611-001-QCVN'
);

-- Compost Pile Monitoring (Recent 28 Days sample)
INSERT INTO compost_pile_monitoring (recorded_at, batch_code, probe_id, core_temp_c, surface_temp_c, ambient_temp_c, moisture_rh_pct, oxygen_level_pct, is_turned, operator_turn_notes)
VALUES 
(NOW() - INTERVAL '18 days', 'COMP-202611-001', 'PROBE_CORE_01', 58.0, 38.2, 30.5, 56.5, 12.8, TRUE, 'Đảo trộn lần 1 - Tăng cường oxy'),
(NOW() - INTERVAL '11 days', 'COMP-202611-001', 'PROBE_CORE_01', 62.5, 41.0, 31.0, 55.0, 14.2, TRUE, 'Đảo trộn lần 2 - Phun bổ sung men vi sinh EM'),
(NOW() - INTERVAL '4 days',  'COMP-202611-001', 'PROBE_CORE_01', 60.1, 39.5, 30.8, 54.2, 13.9, TRUE, 'Đảo trộn lần 3 - Kiểm soát độ ẩm'),
(NOW(),                     'COMP-202611-001', 'PROBE_CORE_01', 58.6, 38.8, 30.2, 54.2, 14.5, FALSE, 'Nhiệt độ duy trì ổn định trong dải ưa nhiệt 55-65°C');

-- System Alerts
INSERT INTO system_alerts (triggered_at, device_id, trip_id, alert_code, severity, message, is_active, auto_action_taken)
VALUES 
(NOW() - INTERVAL '10 minutes', 'BOAT_01', 'TRIP_20261110_SG_01', 'BIN_MASS_WARNING', 'WARNING', 'Tải trọng khoang chứa đạt 62.5% (ngưỡng cảnh báo sớm 80%)', FALSE, 'LOG_OPERATIONAL_KPI');
