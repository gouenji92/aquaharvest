/**
 * ==============================================================================
 * DATABASE CONNECTION POOL & GRACEFUL HYBRID FALLBACK STORE
 * PostgreSQL 16 + TimescaleDB + PostGIS (with In-Memory Fallback & Auto-Reconnect)
 * ==============================================================================
 * Spec & Architecture (GATE 1 & GATE 2):
 * - Seamless automatic failover: In-Memory Store <-> TimescaleDB
 * - Auto-migration: verifies 9 tables on connect; auto-applies schema.sql if missing
 * - Healthcheck reconnect loop: 12-second periodic probe (10-15s requirement)
 * - Zero-crash guarantee: database downtime never crashes SCADA or breaks E-Stop
 * ==============================================================================
 */

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

// ------------------------------------------------------------------------------
// 1. IN-MEMORY STORE (Mirroring 9 TimescaleDB + PostGIS Tables)
// ------------------------------------------------------------------------------
const inMemoryStore = {
  // 1. devices
  devices: [
    {
      device_id: 'BOAT_01',
      device_type: 'HARVESTER_BOAT',
      device_name: 'Tàu Thu Gom Tự Hành AquaHarvest 01',
      hardware_revision: 'v2.4-STM32H7',
      firmware_version: 'v1.4.2-rtos',
      battery_rated_capacity_ah: 100.0,
      bin_max_capacity_kg: 100.0,
      is_active: true
    },
    {
      device_id: 'COMPOST_STA_03',
      device_type: 'COMPOST_STATION',
      device_name: 'Trạm Xử Lý Ủ Sinh Khối Tuần Hoàn Bio-03',
      hardware_revision: 'v1.8-ESP32-S3',
      firmware_version: 'v2.1.0-scada',
      is_active: true
    },
    {
      device_id: 'DOCK_BASE_SG',
      device_type: 'DOCK_BASE',
      device_name: 'Trạm Cập Tàu & Trút Tải Kênh Nhiêu Lộc',
      is_active: true
    }
  ],

  // 2. trips
  trips: [
    {
      trip_id: 'TRIP_20261110_SG_01',
      device_id: 'BOAT_01',
      operator_name: 'KTV. Nguyễn Văn A',
      shift_code: 'SHIFT_MORNING_01',
      start_time: new Date(Date.now() - 3.75 * 3600 * 1000).toISOString(),
      end_time: null,
      status: 'IN_PROGRESS',
      harvested_mass_kg: 62.5,
      area_covered_m2: 4200.0,
      discharge_dock_id: 'DOCK_BASE_SG',
      notes: 'Thu gom lục bình đoạn Cầu Công Lý - Thị Nghè'
    }
  ],

  // 3. telemetry_power
  power: {
    recorded_at: new Date().toISOString(),
    device_id: 'BOAT_01',
    battery_voltage: 25.6,
    battery_current: 14.2,
    battery_soc: 84.0,
    battery_temp_c: 29.8,
    solar_mppt_voltage: 36.2,
    solar_mppt_current: 5.1,
    solar_mppt_power_w: 184.6,
    motor_left_pwm: 180,
    motor_right_pwm: 180,
    conveyor_power_state: true,
    conveyor_current_a: 6.4,
    bin_load_mass_kg: 62.5
  },

  // 4. telemetry_navigation
  navigation: {
    recorded_at: new Date().toISOString(),
    device_id: 'BOAT_01',
    latitude: 10.76262,
    longitude: 106.66017,
    heading_deg: 142.0,
    speed_kmh: 0.85,
    drift_speed_ms: 0.12,
    rtk_fix_status: 'RTK_FIX',
    satellites_tracked: 18,
    is_inside_geofence: true,
    nav_mode: 'AUTO'
  },

  // 5. telemetry_water
  water: {
    recorded_at: new Date().toISOString(),
    device_id: 'BOAT_01',
    water_temp_c: 28.4,
    ph_level: 7.35,
    dissolved_oxygen_mg_l: 4.82,
    turbidity_ntu: 34.5,
    ec_conductivity_us_cm: 412.0,
    total_dissolved_solids_ppm: 206.0,
    sampling_depth_m: 0.30
  },

  // 6. ai_detections
  detections: [
    {
      detection_id: 1042,
      detected_at: new Date().toISOString(),
      class_label: 'hyacinth',
      confidence_score: 0.942,
      bbox_x_min: 0.18,
      bbox_y_min: 0.22,
      bbox_width: 0.48,
      bbox_height: 0.38,
      estimated_density_kg_m2: 4.8,
      collision_risk_level: 'NONE'
    }
  ],

  // 7. system_alerts
  alerts: [
    {
      alert_id: 1,
      triggered_at: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
      device_id: 'BOAT_01',
      alert_code: 'SYSTEM_NOMINAL',
      severity: 'INFO',
      message: 'Hệ thống AIoT Harvester hoạt động ổn định.',
      is_active: false
    }
  ],

  // 8. compost_batches
  compost_batches: [
    {
      batch_code: 'COMP-202611-001',
      station_id: 'COMPOST_STA_03',
      origin_trip_ids: ['TRIP_20261110_SG_01'],
      source_waterway: 'Sài Gòn (Kênh Nhiêu Lộc - Thị Nghè)',
      raw_biomass_mass_kg: 9650.0,
      co_compost_rice_husk_kg: 2970.0,
      co_compost_sawdust_kg: 2230.0,
      initial_c_n_ratio: 28.4,
      current_stage: 'THERMOPHILIC',
      thermophilic_days_count: 14,
      thermophilic_criteria_met: true,
      heavy_metal_test_passed: true,
      lead_pb_ppm: 12.4,
      cadmium_cd_ppm: 0.45,
      arsenic_as_ppm: 1.8,
      mercury_hg_ppm: 0.05,
      qr_code_hash: 'https://aquaharvest.io/verify/COMP-202611-001'
    }
  ],

  // 9. compost_pile_monitoring
  compost_monitoring: {
    recorded_at: new Date().toISOString(),
    batch_code: 'COMP-202611-001',
    probe_id: 'PROBE_CORE_01',
    core_temp_c: 58.6,
    surface_temp_c: 38.8,
    ambient_temp_c: 30.2,
    moisture_rh_pct: 54.2,
    oxygen_level_pct: 14.5,
    is_turned: false,
    operator_turn_notes: 'Nhiệt độ ổn định trong dải ưa nhiệt 55-65°C'
  }
};

// ------------------------------------------------------------------------------
// 2. POOL & HYBRID CONNECTION STATE
// ------------------------------------------------------------------------------
let pool = null;
let isPostgresConnected = false;
let isMigrating = false;
let reconnectTimer = null;
const RECONNECT_INTERVAL_MS = 12000; // 12 seconds check loop (10-15s standard)

const REQUIRED_TABLES = [
  'devices',
  'trips',
  'telemetry_power',
  'telemetry_navigation',
  'telemetry_water',
  'ai_detections',
  'system_alerts',
  'compost_batches',
  'compost_pile_monitoring'
];

function initPool() {
  const connectionString = process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/aquaharvest';
  try {
    if (pool) {
      try { pool.end(); } catch (_) {}
    }
    pool = new Pool({
      connectionString,
      connectionTimeoutMillis: 3000,
      idleTimeoutMillis: 10000,
      max: 10
    });

    pool.on('error', (err) => {
      // Graceful error trap: never crash server on unexpected pool drop
      if (isPostgresConnected) {
        console.warn('[DB Notice] PostgreSQL connection dropped:', err.message);
        isPostgresConnected = false;
      }
    });
  } catch (err) {
    console.warn('[DB] Failed to create pg.Pool:', err.message);
    pool = null;
    isPostgresConnected = false;
  }
}

// ------------------------------------------------------------------------------
// 3. TABLE VERIFICATION & AUTOMATIC MIGRATION
// ------------------------------------------------------------------------------
async function verifyAndMigrateTables(client) {
  if (isMigrating) return;
  isMigrating = true;
  try {
    const res = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
    `);
    const existingTables = (res.rows || []).map(r => r.table_name);
    const missingTables = REQUIRED_TABLES.filter(t => !existingTables.includes(t));

    if (missingTables.length > 0) {
      console.log(`[DB Auto-Migrate] Missing tables detected: ${missingTables.join(', ')}.`);
      console.log(`[DB Auto-Migrate] Applying database/schema.sql to initialize 9 TimescaleDB + PostGIS tables...`);
      
      const schemaPath = path.join(__dirname, 'schema.sql');
      if (fs.existsSync(schemaPath)) {
        const sql = fs.readFileSync(schemaPath, 'utf8');
        await client.query(sql);
        console.log(`[DB Auto-Migrate] SUCCESS! All 9 TimescaleDB tables, triggers and seed data initialized.`);
      } else {
        console.warn(`[DB Auto-Migrate] schema.sql not found at: ${schemaPath}`);
      }
    } else {
      console.log(`[DB] Verified 9/9 TimescaleDB + PostGIS tables present and active.`);
    }
  } catch (err) {
    console.warn('[DB Auto-Migrate Notice] Table verification/migration notice:', err.message);
  } finally {
    isMigrating = false;
  }
}

// ------------------------------------------------------------------------------
// 4. CONNECTION HEALTHCHECK & AUTO-RECONNECT
// ------------------------------------------------------------------------------
async function checkDatabaseConnection() {
  if (!pool) {
    initPool();
  }
  if (!pool) {
    isPostgresConnected = false;
    return false;
  }

  let client = null;
  try {
    client = await pool.connect();
    const res = await client.query('SELECT NOW() as now');
    const wasConnected = isPostgresConnected;
    isPostgresConnected = true;

    if (!wasConnected) {
      console.log(`[DB] PostgreSQL 16 + TimescaleDB ONLINE! Connected at: ${res.rows[0].now}`);
      await verifyAndMigrateTables(client);
      console.log(`[DB] SCADA telemetry now actively streaming to TimescaleDB Hypertables.`);
    }
    client.release();
    return true;
  } catch (err) {
    if (client) {
      try { client.release(); } catch (_) {}
    }
    if (isPostgresConnected) {
      console.warn(`[DB Notice] PostgreSQL connection dropped (${err.message}). Falling back to In-Memory Store.`);
    } else {
      // First boot or offline
      // console.log('[DB] PostgreSQL server not reachable yet. Operating in High-Performance In-Memory Store.');
    }
    isPostgresConnected = false;
    return false;
  }
}

// Start periodic reconnect loop (12s)
function startHealthcheckLoop() {
  if (reconnectTimer) return;
  reconnectTimer = setInterval(async () => {
    await checkDatabaseConnection();
  }, RECONNECT_INTERVAL_MS);
  if (reconnectTimer.unref) {
    reconnectTimer.unref();
  }
}

// ------------------------------------------------------------------------------
// 5. QUERY RUNNER (WITH GRACEFUL FALLBACK)
// ------------------------------------------------------------------------------
async function query(text, params) {
  if (isPostgresConnected && pool) {
    try {
      return await pool.query(text, params);
    } catch (err) {
      console.warn('[DB Query Error - Falling back to in-memory]', err.message);
      isPostgresConnected = false;
    }
  }
  return null;
}

// ------------------------------------------------------------------------------
// 6. REALTIME TELEMETRY PERSISTENCE (HYPERTABLES & IN-MEMORY)
// ------------------------------------------------------------------------------
async function persistTelemetry({ power, navigation, water, compost }) {
  // Always update in-memory state for instant SCADA reads
  if (power) inMemoryStore.power = { ...inMemoryStore.power, ...power };
  if (navigation) inMemoryStore.navigation = { ...inMemoryStore.navigation, ...navigation };
  if (water) inMemoryStore.water = { ...inMemoryStore.water, ...water };
  if (compost) inMemoryStore.compost_monitoring = { ...inMemoryStore.compost_monitoring, ...compost };

  // Write to TimescaleDB if connected
  if (isPostgresConnected && pool) {
    const now = new Date();
    try {
      if (power) {
        await pool.query(
          `INSERT INTO telemetry_power (
            recorded_at, device_id, trip_id, battery_voltage, battery_current, battery_soc, 
            battery_temp_c, solar_mppt_voltage, solar_mppt_current, solar_mppt_power_w, 
            motor_left_pwm, motor_right_pwm, conveyor_power_state, conveyor_current_a, bin_load_mass_kg
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
          ON CONFLICT (recorded_at, device_id) DO NOTHING`,
          [
            power.recorded_at || now,
            power.device_id || 'BOAT_01',
            power.trip_id || 'TRIP_20261110_SG_01',
            power.battery_voltage ?? 25.6,
            power.battery_current ?? 0.0,
            power.battery_soc ?? 100.0,
            power.battery_temp_c ?? 29.0,
            power.solar_mppt_voltage ?? 0.0,
            power.solar_mppt_current ?? 0.0,
            power.solar_mppt_power_w ?? 0.0,
            power.motor_left_pwm ?? 0,
            power.motor_right_pwm ?? 0,
            power.conveyor_power_state ?? false,
            power.conveyor_current_a ?? 0.0,
            power.bin_load_mass_kg ?? 0.0
          ]
        );
      }

      if (navigation) {
        await pool.query(
          `INSERT INTO telemetry_navigation (
            recorded_at, device_id, trip_id, latitude, longitude, heading_deg, speed_kmh, 
            drift_speed_ms, rtk_fix_status, satellites_tracked, is_inside_geofence, nav_mode
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          ON CONFLICT (recorded_at, device_id) DO NOTHING`,
          [
            navigation.recorded_at || now,
            navigation.device_id || 'BOAT_01',
            navigation.trip_id || 'TRIP_20261110_SG_01',
            navigation.latitude ?? 10.76262,
            navigation.longitude ?? 106.66017,
            navigation.heading_deg ?? 0.0,
            navigation.speed_kmh ?? 0.0,
            navigation.drift_speed_ms ?? 0.0,
            navigation.rtk_fix_status || 'RTK_FIX',
            navigation.satellites_tracked ?? 16,
            navigation.is_inside_geofence !== false,
            navigation.nav_mode || 'AUTO'
          ]
        );
      }

      if (water) {
        await pool.query(
          `INSERT INTO telemetry_water (
            recorded_at, device_id, trip_id, water_temp_c, ph_level, dissolved_oxygen_mg_l, 
            turbidity_ntu, ec_conductivity_us_cm, total_dissolved_solids_ppm, sampling_depth_m
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
          ON CONFLICT (recorded_at, device_id) DO NOTHING`,
          [
            water.recorded_at || now,
            water.device_id || 'BOAT_01',
            water.trip_id || 'TRIP_20261110_SG_01',
            water.water_temp_c ?? 28.0,
            water.ph_level ?? 7.35,
            water.dissolved_oxygen_mg_l ?? 4.8,
            water.turbidity_ntu ?? 34.0,
            water.ec_conductivity_us_cm ?? 412.0,
            water.total_dissolved_solids_ppm ?? 206.0,
            water.sampling_depth_m ?? 0.30
          ]
        );
      }

      if (compost) {
        await pool.query(
          `INSERT INTO compost_pile_monitoring (
            recorded_at, batch_code, probe_id, core_temp_c, surface_temp_c, ambient_temp_c, 
            moisture_rh_pct, oxygen_level_pct, is_turned, operator_turn_notes
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
          ON CONFLICT (recorded_at, batch_code, probe_id) DO NOTHING`,
          [
            compost.recorded_at || now,
            compost.batch_code || 'COMP-202611-001',
            compost.probe_id || 'PROBE_CORE_01',
            compost.core_temp_c ?? 58.0,
            compost.surface_temp_c ?? 38.0,
            compost.ambient_temp_c ?? 30.0,
            compost.moisture_rh_pct ?? 55.0,
            compost.oxygen_level_pct ?? 14.5,
            compost.is_turned ?? false,
            compost.operator_turn_notes || 'Giám sát nhiệt độ tự động'
          ]
        );
      }
    } catch (err) {
      console.warn('[DB Persist Notice] Transient error while writing telemetry to TimescaleDB:', err.message);
      isPostgresConnected = false;
    }
  }
}

// ------------------------------------------------------------------------------
// 7. ALERT & DETECTION RECORDING
// ------------------------------------------------------------------------------
async function recordAlert(alert) {
  inMemoryStore.alerts.unshift(alert);
  if (inMemoryStore.alerts.length > 50) inMemoryStore.alerts.length = 50;

  if (isPostgresConnected && pool) {
    try {
      await pool.query(
        `INSERT INTO system_alerts (
          triggered_at, device_id, trip_id, alert_code, severity, message, is_active, auto_action_taken
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          alert.triggered_at || new Date(),
          alert.device_id || 'BOAT_01',
          alert.trip_id || 'TRIP_20261110_SG_01',
          alert.alert_code || 'ALERT',
          alert.severity || 'INFO',
          alert.message || '',
          alert.is_active !== false,
          alert.auto_action_taken || null
        ]
      );
    } catch (err) {
      console.warn('[DB Alert Notice] Failed to save alert to PostgreSQL:', err.message);
      isPostgresConnected = false;
    }
  }
}

async function recordDetection(detection) {
  inMemoryStore.detections.unshift(detection);
  if (inMemoryStore.detections.length > 50) inMemoryStore.detections.length = 50;

  if (isPostgresConnected && pool) {
    try {
      await pool.query(
        `INSERT INTO ai_detections (
          detected_at, device_id, trip_id, class_label, confidence_score, 
          bbox_x_min, bbox_y_min, bbox_width, bbox_height, estimated_density_kg_m2, collision_risk_level
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          detection.detected_at || new Date(),
          detection.device_id || 'BOAT_01',
          detection.trip_id || 'TRIP_20261110_SG_01',
          detection.class_label || 'hyacinth',
          detection.confidence_score ?? 0.9,
          detection.bbox_x_min ?? 0.0,
          detection.bbox_y_min ?? 0.0,
          detection.bbox_width ?? 0.0,
          detection.bbox_height ?? 0.0,
          detection.estimated_density_kg_m2 ?? 0.0,
          detection.collision_risk_level || 'NONE'
        ]
      );
    } catch (err) {
      console.warn('[DB Detection Notice] Failed to save detection to PostgreSQL:', err.message);
      isPostgresConnected = false;
    }
  }
}

// ------------------------------------------------------------------------------
// 8. INITIALIZATION & EXPORTS
// ------------------------------------------------------------------------------
// Run initial probe on module load
checkDatabaseConnection().catch(() => {});
// Start 12s healthcheck & auto-reconnect cycle
startHealthcheckLoop();

module.exports = {
  pool,
  query,
  checkDatabaseConnection,
  getIsConnected: () => isPostgresConnected,
  inMemoryStore,
  persistTelemetry,
  recordAlert,
  recordDetection,
  verifyAndMigrateTables,
  stopHealthcheckLoop: () => {
    if (reconnectTimer) clearInterval(reconnectTimer);
  }
};
