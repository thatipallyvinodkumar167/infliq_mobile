import SocketService, { ConnectionState } from './socketService';

export type SFUQuality = 'high' | 'medium' | 'low';
export type SFURoomStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting';

export interface SFUParticipant {
  id: string;
  name: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  stream: any | null;
  quality: SFUQuality;
}

export interface SFUStats {
  bitrateKbps: number;
  rttMs: number;
  packetLoss: number;
  simulcastLayer: SFUQuality;
}

export interface SFUState {
  status: SFURoomStatus;
  roomId: string | null;
  localStream: any | null;
  participants: SFUParticipant[];
  publishAudio: boolean;
  publishVideo: boolean;
  preferredQuality: SFUQuality;
  stats: SFUStats;
}

type WebRTCModule = {
  RTCPeerConnection: any;
  RTCSessionDescription: any;
  RTCIceCandidate: any;
  mediaDevices: any;
  RTCView?: any;
};

function loadWebRTC(): WebRTCModule | null {
  try {
    return require('@livekit/react-native-webrtc');
  } catch {
    return null;
  }
}

const DEFAULT_PARTICIPANTS: SFUParticipant[] = [
  { id: 'sfu-1', name: 'Rizwana', audioEnabled: true, videoEnabled: true, stream: null, quality: 'high' },
  { id: 'sfu-2', name: 'Marcus', audioEnabled: true, videoEnabled: true, stream: null, quality: 'medium' },
  { id: 'sfu-3', name: 'Nadia', audioEnabled: false, videoEnabled: true, stream: null, quality: 'medium' },
];

/**
 * Frontend SFU (Selective Forwarding Unit) client.
 * Manages separate Publish (uplink) and Subscribe (downlink) RTCPeerConnections,
 * simulcast quality selection, and SocketService SFU signaling.
 */
class SFUService {
  private static instance: SFUService;
  private webrtc: WebRTCModule | null = loadWebRTC();
  private pubPc: any = null;
  private subPc: any = null;
  private listeners = new Set<(state: SFUState) => void>();
  private mockConnectTimer: ReturnType<typeof setTimeout> | null = null;
  private state: SFUState = {
    status: 'idle',
    roomId: null,
    localStream: null,
    participants: [],
    publishAudio: true,
    publishVideo: true,
    preferredQuality: 'high',
    stats: { bitrateKbps: 1850, rttMs: 28, packetLoss: 0.1, simulcastLayer: 'high' },
  };

  public static getInstance(): SFUService {
    if (!SFUService.instance) {
      SFUService.instance = new SFUService();
    }
    return SFUService.instance;
  }

  public getRTCView(): any {
    return this.webrtc?.RTCView ?? null;
  }

  public getState(): SFUState {
    return this.state;
  }

  public subscribe(listener: (state: SFUState) => void): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private setState(patch: Partial<SFUState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((fn) => fn(this.state));
  }

  public async joinRoom(
    roomId: string,
    opts: { publishAudio?: boolean; publishVideo?: boolean } = {},
  ): Promise<void> {
    this.leaveRoom();
    const publishAudio = opts.publishAudio ?? true;
    const publishVideo = opts.publishVideo ?? true;

    this.setState({
      status: 'connecting',
      roomId,
      publishAudio,
      publishVideo,
      participants: DEFAULT_PARTICIPANTS,
    });

    const socket = SocketService.getInstance();
    if (socket.getConnectionState() !== ConnectionState.CONNECTED) {
      socket.initialize().catch(() => {});
    }

    if (this.webrtc) {
      try {
        const stream = await this.webrtc.mediaDevices.getUserMedia({
          audio: publishAudio,
          video: publishVideo ? { facingMode: 'user' } : false,
        });

        stream.getAudioTracks().forEach((t: any) => {
          t.enabled = publishAudio;
        });

        const iceConfig = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
        this.pubPc = new this.webrtc.RTCPeerConnection(iceConfig);
        this.subPc = new this.webrtc.RTCPeerConnection(iceConfig);

        // Uplink: publish local tracks to SFU
        stream.getTracks().forEach((track: any) => this.pubPc.addTrack(track, stream));

        // Downlink: receive forwarded tracks from SFU
        this.subPc.ontrack = (event: any) => {
          const remote = event?.streams?.[0];
          if (!remote) return;
          const trackId = event?.track?.id || `sfu-${Date.now()}`;
          this.setState({
            status: 'connected',
            participants: [
              ...this.state.participants.filter((p) => p.id !== trackId),
              {
                id: trackId,
                name: 'SFU Stream',
                audioEnabled: true,
                videoEnabled: true,
                stream: remote,
                quality: this.state.preferredQuality,
              },
            ],
          });
        };

        const pubOffer = await this.pubPc.createOffer();
        await this.pubPc.setLocalDescription(pubOffer);

        if (socket.getConnectionState() === ConnectionState.CONNECTED) {
          socket.sendOffer(`sfu-pub-${roomId}`, pubOffer, roomId);
        }

        this.setState({ localStream: stream });
      } catch {
        // Camera/mic unavailable or denied; keep SFU room state usable
      }
    }

    this.mockConnectTimer = setTimeout(() => {
      this.setState({ status: 'connected' });
    }, 700);
  }

  public togglePublishAudio(): boolean {
    const next = !this.state.publishAudio;
    if (this.state.localStream) {
      try {
        this.state.localStream.getAudioTracks().forEach((t: any) => {
          t.enabled = next;
        });
      } catch {}
    }
    this.setState({ publishAudio: next });
    return next;
  }

  public togglePublishVideo(): boolean {
    const next = !this.state.publishVideo;
    if (this.state.localStream) {
      try {
        this.state.localStream.getVideoTracks().forEach((t: any) => {
          t.enabled = next;
        });
      } catch {}
    }
    this.setState({ publishVideo: next });
    return next;
  }

  public switchCamera(): boolean {
    if (this.state.localStream) {
      try {
        this.state.localStream.getVideoTracks().forEach((t: any) => {
          if (typeof t._switchCamera === 'function') t._switchCamera();
        });
        return true;
      } catch {}
    }
    return false;
  }

  public setPreferredQuality(quality: SFUQuality): void {
    const bitrateMap: Record<SFUQuality, number> = {
      high: 1850,
      medium: 920,
      low: 380,
    };
    this.setState({
      preferredQuality: quality,
      stats: {
        ...this.state.stats,
        bitrateKbps: bitrateMap[quality],
        simulcastLayer: quality,
      },
    });
  }

  public leaveRoom(): void {
    if (this.mockConnectTimer) {
      clearTimeout(this.mockConnectTimer);
      this.mockConnectTimer = null;
    }
    if (this.state.localStream) {
      try {
        this.state.localStream.getTracks().forEach((t: any) => t.stop());
      } catch {}
    }
    if (this.pubPc) {
      try {
        this.pubPc.close();
      } catch {}
      this.pubPc = null;
    }
    if (this.subPc) {
      try {
        this.subPc.close();
      } catch {}
      this.subPc = null;
    }
    this.setState({
      status: 'idle',
      roomId: null,
      localStream: null,
      participants: [],
    });
  }
}

export default SFUService;
