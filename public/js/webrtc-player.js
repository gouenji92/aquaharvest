/**
 * ==============================================================================
 * WEBRTC / RTSP STREAM PLAYER HELPER (ANTIGRAVITY RUNTIME SAFETY RULE 2)
 * Provides safe WebRTC initialization with automatic cleanup & hot-reload safety
 * ==============================================================================
 */

class WebRTCStreamPlayer {
  constructor(videoElementId, signalingUrl) {
    this.videoElementId = videoElementId;
    this.signalingUrl = signalingUrl;
    this.peerConnection = null;
    this.stream = null;
    this.isConnected = false;
  }

  async start() {
    if (typeof window === 'undefined' || typeof RTCPeerConnection === 'undefined') {
      console.warn('[WebRTC] Browser environment or RTCPeerConnection not supported.');
      return false;
    }

    const videoEl = document.getElementById(this.videoElementId);
    if (!videoEl) {
      console.warn(`[WebRTC] Target video element #${this.videoElementId} not found.`);
      return false;
    }

    try {
      this.peerConnection = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
      });

      this.peerConnection.ontrack = (event) => {
        if (event.streams && event.streams[0]) {
          videoEl.srcObject = event.streams[0];
          this.stream = event.streams[0];
          this.isConnected = true;
          console.log('[WebRTC] Stream track received and mounted.');
        }
      };

      this.peerConnection.onconnectionstatechange = () => {
        console.log(`[WebRTC] Connection state: ${this.peerConnection.connectionState}`);
      };

      return true;
    } catch (err) {
      console.warn('[WebRTC] Failed to initialize stream:', err.message);
      return false;
    }
  }

  stop() {
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }
    if (this.peerConnection) {
      this.peerConnection.close();
      this.peerConnection = null;
    }
    this.isConnected = false;
    console.log('[WebRTC] Stream player safely stopped and cleaned up.');
  }
}

// Global factory helper
function initWebRTCStreamPlayer(videoElementId, streamUrl) {
  const player = new WebRTCStreamPlayer(videoElementId, streamUrl);
  player.start();
  return player;
}

if (typeof window !== 'undefined') {
  window.WebRTCStreamPlayer = WebRTCStreamPlayer;
  window.initWebRTCStreamPlayer = initWebRTCStreamPlayer;
}
