#!/usr/bin/env python3
"""
==============================================================================
AQUA-HARVEST BOAT HARDWARE SIMULATOR (boat_simulator.py)
AIoT Autonomous Hyacinth Harvester & Composting System
==============================================================================
Generates realtime ICD NDJSON UART frames (115200 bps) & pushes telemetry
to the SCADA Web Server / MQTT broker.
"""

import time
import json
import math
import random
import urllib.request
import urllib.error

API_BASE = "http://localhost:3000/api"

class BoatSimulator:
    def __init__(self, device_id="BOAT_01"):
        self.device_id = device_id
        # Navigation kinematics
        self.lat = 10.76262
        self.lon = 106.66017
        self.heading = 142.0
        self.speed = 0.85
        self.nav_mode = "AUTO"
        
        # Power & energy (25.6V 100Ah LiFePO4)
        self.soc = 84.0
        self.voltage = 25.6
        self.current = 14.2
        self.mppt_w = 184.6
        self.motor_l = 180
        self.motor_r = 180
        self.conveyor_on = True
        self.conveyor_a = 6.4
        self.bin_mass_kg = 62.5

        # Water sensors
        self.ph = 7.35
        self.do_val = 4.82
        self.turbidity = 34.5
        self.water_temp = 28.4

    def tick(self):
        # Motion simulation along waterway corridor
        if self.nav_mode == "AUTO":
            self.lat += 0.00001 * math.cos(math.radians(self.heading)) + random.uniform(-0.000002, 0.000002)
            self.lon += 0.00001 * math.sin(math.radians(self.heading)) + random.uniform(-0.000002, 0.000002)
            self.speed = round(0.80 + random.uniform(0, 0.15), 2)
            self.heading = round(140.0 + random.uniform(0, 4), 1)

            # Gradual harvesting accumulation
            if self.conveyor_on and self.bin_mass_kg < 95.0:
                self.bin_mass_kg = round(self.bin_mass_kg + random.uniform(0.05, 0.15), 2)

            # Slow battery discharge with MPPT solar offset
            self.soc = max(15.0, round(self.soc - 0.02, 2))
            self.voltage = round(24.0 + (self.soc / 100.0) * 1.8, 2)

        # Build NDJSON Telemetry Frames
        now_ts = int(time.time())

        pwr_frame = {
            "t": now_ts,
            "type": "PWR",
            "id": self.device_id,
            "bat_v": self.voltage,
            "bat_a": self.current,
            "soc": self.soc,
            "mppt_w": self.mppt_w,
            "mot_l": self.motor_l,
            "mot_r": self.motor_r,
            "conv": self.conveyor_on,
            "conv_a": self.conveyor_a,
            "bin_kg": self.bin_mass_kg
        }

        nav_frame = {
            "t": now_ts,
            "type": "NAV",
            "id": self.device_id,
            "lat": round(self.lat, 6),
            "lon": round(self.lon, 6),
            "spd": self.speed,
            "hdg": self.heading,
            "rtk": 4, # RTK Fix
            "mode": self.nav_mode
        }

        wtr_frame = {
            "t": now_ts,
            "type": "WTR",
            "id": self.device_id,
            "ph": round(self.ph + random.uniform(-0.02, 0.02), 2),
            "do": round(self.do_val + random.uniform(-0.03, 0.03), 2),
            "turb": round(self.turbidity + random.uniform(-0.5, 0.5), 1),
            "temp": round(self.water_temp + random.uniform(-0.1, 0.1), 1)
        }

        return pwr_frame, nav_frame, wtr_frame

def main():
    print("=" * 78)
    print(" AQUA-HARVEST BOAT HARDWARE SIMULATOR (115200 bps NDJSON UART)")
    print(f" Target Server API: {API_BASE}")
    print(" Press Ctrl+C to terminate.")
    print("=" * 78)

    sim = BoatSimulator()

    try:
        while True:
            pwr, nav, wtr = sim.tick()
            
            # Print NDJSON to standard output (UART stream representation)
            print(json.dumps(pwr))
            print(json.dumps(nav))
            print(json.dumps(wtr))

            time.sleep(1.0)
    except KeyboardInterrupt:
        print("\n[SIMULATOR] Dừng mô phỏng an toàn.")

if __name__ == "__main__":
    main()
