/**
 * ==============================================================================
 * MQTT BROKER CLIENT SERVICE (9 TOPICS ICD SPECIFICATION)
 * Handles telemetry ingest and remote command routing
 * ==============================================================================
 */

require('dotenv').config();
const mqtt = require('mqtt');

let client = null;
const TOPICS = [
  'boat01/telemetry/power',
  'boat01/telemetry/nav',
  'boat01/telemetry/water',
  'boat01/ai/detections',
  'boat01/alerts/critical',
  'boat01/commands/thrust',
  'boat01/commands/actuator',
  'compost/station03/telemetry',
  'compost/station03/batch_status'
];

function initMqtt(onMessageCallback) {
  const brokerUrl = process.env.MQTT_BROKER_URL || 'mqtt://localhost:1883';
  const clientId = process.env.MQTT_CLIENT_ID || `scada_server_${Math.random().toString(16).substring(2, 8)}`;

  console.log(`[MQTT] Attempting connection to Broker: ${brokerUrl}`);

  try {
    client = mqtt.connect(brokerUrl, {
      clientId,
      reconnectPeriod: 5000,
      connectTimeout: 3000
    });

    client.on('connect', () => {
      console.log(`[MQTT] Connected to Mosquitto Broker! Subscribing to 9 ICD topics...`);
      client.subscribe(TOPICS, (err) => {
        if (!err) {
          console.log(`[MQTT] Successfully subscribed to: ${TOPICS.join(', ')}`);
        }
      });
    });

    client.on('message', (topic, message) => {
      try {
        const payload = JSON.parse(message.toString());
        if (onMessageCallback) onMessageCallback(topic, payload);
      } catch (e) {
        console.warn(`[MQTT] Non-JSON payload received on ${topic}`);
      }
    });

    client.on('error', (err) => {
      // Quietly log and retry without crashing node process
      // console.warn('[MQTT Notice] Broker offline, will retry in 5s');
    });

    client.on('offline', () => {
      // console.warn('[MQTT] Broker offline.');
    });

  } catch (err) {
    console.warn('[MQTT] Client initialization notice:', err.message);
  }
}

function publish(topic, payload) {
  if (client && client.connected) {
    client.publish(topic, JSON.stringify(payload));
  }
}

module.exports = {
  initMqtt,
  publish,
  TOPICS
};
