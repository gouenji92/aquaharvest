"""Stream MJPEG truc tiep tu webcam Windows (CAP_DSHOW) ra stdout cho server.js (/api/ai/cam-stream)."""
import sys
import time
import cv2

idx = int(sys.argv[1]) if len(sys.argv) > 1 else 0
cap = cv2.VideoCapture(idx, cv2.CAP_DSHOW)
if not cap.isOpened():
    cap = cv2.VideoCapture(idx)
if not cap.isOpened():
    sys.exit(1)

cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
out = sys.stdout.buffer

try:
    while True:
        ok, frame = cap.read()
        if not ok:
            time.sleep(0.05)
            continue
        ok, buf = cv2.imencode(".jpg", frame, [int(cv2.IMWRITE_JPEG_QUALITY), 78])
        if not ok:
            continue
        data = buf.tobytes()
        out.write(b"--frame\r\nContent-Type: image/jpeg\r\nContent-Length: " + str(len(data)).encode() + b"\r\n\r\n" + data + b"\r\n")
        out.flush()
        time.sleep(0.066)  # ~15 FPS muot, nhe CPU
except (BrokenPipeError, KeyboardInterrupt, OSError):
    pass
finally:
    cap.release()
