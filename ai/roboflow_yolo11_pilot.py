"""
AquaHarvest YOLO11 Visual Pilot — Roboflow Serverless Cloud API (obj-detection-a8pdx/2)
- Xác thực an toàn qua HTTP Header (`api_key_transport="header"`, KHÔNG truyền key trên URL).
- Đọc `ROBOFLOW_API_KEY` và `ROBOFLOW_MODEL_ID` từ biến môi trường hoặc file `.env` (gitignore).
- Hỗ trợ đầu vào: file ảnh cục bộ, URL ảnh, file video (.mp4) hoặc Webcam (`--source 0`).
- Đẩy kết quả nhận diện lên MQTT `boat01/ai/detections` (cập nhật Web SCADA realtime).
- Tùy chọn `--pilot` để gửi lệnh lái `left_pwm`/`right_pwm` lên `boat01/commands/thrust`.

Cách chạy:
  python ai/roboflow_yolo11_pilot.py --source test.jpg --no-show
  python ai/roboflow_yolo11_pilot.py --source https://... --no-show
  python ai/roboflow_yolo11_pilot.py --source 0
  python ai/roboflow_yolo11_pilot.py --source 0 --pilot
"""
import argparse
import json
import os
import sys
import tempfile
import time

try:
    from inference_sdk import InferenceHTTPClient, InferenceConfiguration
except ImportError:
    sys.exit("Thieu thu vien inference-sdk. Cai nhanh: pip install inference-sdk")

try:
    import cv2
except ImportError:
    cv2 = None

try:
    import paho.mqtt.client as mqtt
except ImportError:
    mqtt = None

API_URL = "https://serverless.roboflow.com"
DEFAULT_MODEL_ID = "obj-detection-a8pdx/2"


def load_env(name, default=""):
    val = os.getenv(name, "").strip()
    if val:
        return val
    env_path = os.path.join(os.path.dirname(__file__), "..", ".env")
    if os.path.exists(env_path):
        with open(env_path, encoding="utf-8") as f:
            for line in f:
                s = line.strip()
                if s.startswith(f"{name}="):
                    return s.split("=", 1)[1].strip().strip('"').strip("'")
    return default


def create_client(api_key, conf=0.40):
    cfg = InferenceConfiguration(
        api_key_transport="header",
        confidence_threshold=conf,
    )
    return InferenceHTTPClient(api_url=API_URL, api_key=api_key).configure(cfg)


def map_class_label(raw_class):
    c = (raw_class or "").lower()
    if any(k in c for k in ("hyacinth", "water_hyacinth", "weed", "plant", "beo")):
        return "hyacinth"
    if any(k in c for k in ("plastic", "trash", "bottle", "bag", "waste", "garbage", "metal", "clothes")):
        return "plastic_waste"
    return raw_class or "obstacle"


def compute_steering(preds, width, height, base_pwm=120, kp=70):
    """Chọn cụm lục bình lớn/gần nhất (nửa dưới khung hình) -> tính PWM trái/phải."""
    targets = [p for p in preds if map_class_label(p.get("class")) == "hyacinth"] or preds
    if not targets:
        return 0, 0, "KHONG THAY MUC TIEU (CHO)"
    target = max(targets, key=lambda p: (p["width"] * p["height"]) * (0.5 + p["y"] / max(height, 1)))
    ex = (target["x"] - width / 2.0) / max(width / 2.0, 1.0)
    left = int(max(0, min(255, base_pwm + kp * ex)))
    right = int(max(0, min(255, base_pwm - kp * ex)))
    direction = "THANG (VOT)" if abs(ex) < 0.18 else ("RE PHAI ->" if ex > 0 else "<- RE TRAI")
    return left, right, f"{direction} (ex={ex:+.2f})"


def to_scada_detections(preds):
    return [
        {
            "class_label": map_class_label(p.get("class")),
            "raw_class": p.get("class", ""),
            "confidence_score": round(float(p.get("confidence", 0)), 3),
            "bbox": [round(p["x"], 1), round(p["y"], 1), round(p["width"], 1), round(p["height"], 1)],
        }
        for p in preds
    ]


def draw_overlay(frame, preds, status_text):
    h, w = frame.shape[:2]
    cv2.line(frame, (w // 2, 0), (w // 2, h), (180, 180, 180), 1)
    for p in preds:
        x1 = int(p["x"] - p["width"] / 2)
        y1 = int(p["y"] - p["height"] / 2)
        x2 = int(p["x"] + p["width"] / 2)
        y2 = int(p["y"] + p["height"] / 2)
        lbl = map_class_label(p.get("class"))
        color = (16, 185, 129) if lbl == "hyacinth" else (168, 85, 247)
        text = f"{p.get('class', lbl)} {p.get('confidence', 0)*100:.0f}%"
        cv2.rectangle(frame, (x1, y1), (x2, y2), color, 2)
        cv2.putText(frame, text, (x1, max(18, y1 - 6)), cv2.FONT_HERSHEY_SIMPLEX, 0.55, color, 2)
    cv2.rectangle(frame, (0, 0), (w, 34), (15, 23, 42), -1)
    cv2.putText(frame, status_text, (10, 23), cv2.FONT_HERSHEY_SIMPLEX, 0.58, (56, 189, 248), 2)
    return frame


def main():
    ap = argparse.ArgumentParser(description="AquaHarvest YOLO11 Pilot (Roboflow Serverless)")
    ap.add_argument("--source", default="0", help="0 (webcam), duong dan anh/video hoac URL anh")
    ap.add_argument("--model", default=load_env("ROBOFLOW_MODEL_ID", DEFAULT_MODEL_ID), help="Roboflow model_id")
    ap.add_argument("--conf", type=float, default=0.40, help="Nguong tin cay (mac dinh 0.40)")
    ap.add_argument("--interval", type=float, default=0.5, help="Chu ky goi API cho video/webcam (giay)")
    ap.add_argument("--mqtt-host", default="192.168.1.4", help="IP Mosquitto Broker")
    ap.add_argument("--mqtt-port", type=int, default=1883, help="Port Mosquitto")
    ap.add_argument("--no-mqtt", action="store_true", help="Khong day len MQTT")
    ap.add_argument("--no-show", action="store_true", help="Khong mo cua so OpenCV (chi in JSON)")
    ap.add_argument("--pilot", action="store_true", help="Gui lenh lai PWM xuong boat01/commands/thrust")
    args = ap.parse_args()

    api_key = load_env("ROBOFLOW_API_KEY")
    if not api_key:
        sys.exit("Chua co ROBOFLOW_API_KEY! Them ROBOFLOW_API_KEY=... vao .env hoac bien moi truong.")

    rf_client = create_client(api_key, args.conf)

    mqtt_client = None
    if not args.no_mqtt and mqtt is not None:
        mqtt_client = mqtt.Client()
        try:
            mqtt_client.connect(args.mqtt_host, args.mqtt_port, 30)
            mqtt_client.loop_start()
        except Exception as e:
            print(f"[MQTT] Khong ket noi duoc ({e}) -> chay che do local", file=sys.stderr)
            mqtt_client = None

    is_url = args.source.startswith(("http://", "https://"))
    is_img = is_url or (os.path.isfile(args.source) and args.source.lower().endswith((".jpg", ".jpeg", ".png", ".webp")))

    if is_img:
        result = rf_client.infer(args.source, model_id=args.model)
        preds = result.get("predictions", [])
        img_meta = result.get("image", {})
        w, h = img_meta.get("width", 640), img_meta.get("height", 480)
        l_pwm, r_pwm, nav = compute_steering(preds, w, h)
        scada_dets = to_scada_detections(preds)

        if mqtt_client:
            mqtt_client.publish("boat01/ai/detections", json.dumps({"detections": scada_dets, "model": args.model}))
            if args.pilot:
                mqtt_client.publish("boat01/commands/thrust", json.dumps({"left_pwm": l_pwm, "right_pwm": r_pwm}))
            time.sleep(0.2)
            mqtt_client.loop_stop()
            mqtt_client.disconnect()

        print(json.dumps({
            "model_id": args.model,
            "count": len(preds),
            "steering": {"left_pwm": l_pwm, "right_pwm": r_pwm, "summary": nav},
            "detections": scada_dets,
        }, ensure_ascii=False, indent=2))

        if not args.no_show and cv2 is not None and os.path.isfile(args.source):
            img = cv2.imread(args.source)
            if img is not None:
                cv2.imshow("AquaHarvest Roboflow Inference", draw_overlay(img, preds, f"Objects: {len(preds)} | {nav}"))
                cv2.waitKey(0)
                cv2.destroyAllWindows()
        return

    if cv2 is None:
        sys.exit("Can cai opencv-python de chay video/webcam: pip install opencv-python")

    src = int(args.source) if args.source.isdigit() else args.source
    cap = cv2.VideoCapture(src)
    if not cap.isOpened():
        sys.exit(f"Khong mo duoc nguon camera/video: {args.source}")

    print(f"[Roboflow] Dang chay {args.model} qua header-auth (nhan 'q' de thoat)...")
    preds, last_call, status = [], 0.0, "Dang khoi dong..."
    tmp_path = os.path.join(tempfile.gettempdir(), "aquaharvest_rf_frame.jpg")
    try:
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            now = time.time()
            if now - last_call >= args.interval:
                last_call = now
                try:
                    cv2.imwrite(tmp_path, frame, [int(cv2.IMWRITE_JPEG_QUALITY), 80])
                    result = rf_client.infer(tmp_path, model_id=args.model)
                    preds = result.get("predictions", [])
                    l_pwm, r_pwm, nav = compute_steering(preds, frame.shape[1], frame.shape[0])
                    status = f"Objects: {len(preds)} | L:{l_pwm} R:{r_pwm} | {nav}"
                    if mqtt_client:
                        mqtt_client.publish("boat01/ai/detections", json.dumps({"detections": to_scada_detections(preds), "model": args.model}))
                        if args.pilot:
                            mqtt_client.publish("boat01/commands/thrust", json.dumps({"left_pwm": l_pwm, "right_pwm": r_pwm}))
                except Exception as e:
                    status = f"Loi suy luan: {e}"
            if not args.no_show:
                cv2.imshow("AquaHarvest Roboflow Pilot", draw_overlay(frame, preds, status))
                if cv2.waitKey(1) & 0xFF == ord("q"):
                    break
    finally:
        cap.release()
        if not args.no_show:
            cv2.destroyAllWindows()
        if os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except OSError:
                pass
        if mqtt_client:
            mqtt_client.loop_stop()
            mqtt_client.disconnect()


if __name__ == "__main__":
    main()
