import { AppState } from 'react-native';
import { messagingAPI, newClientMessageId, realtime, type RealtimeProfile } from './realtimeClient';

export interface CallUser {
  id: string;
  name: string;
  avatar: string;
}

export interface CallState {
  isInCall: boolean;
  isIncoming: boolean;
  isOutgoing: boolean;
  callType: 'audio' | 'video';
  remoteUser?: CallUser;
  localStream?: any;
  remoteStream?: any;
  isConnected: boolean;
  isMuted: boolean;
  isVideoOff: boolean;
  isSpeaker: boolean;
  callStartTime?: Date;
  statusText?: string;
  unavailable?: string;
}

type IceServer = { urls: string | string[]; username?: string; credential?: string };

function loadWebRTC(): any | null {
  try {
    return require('@livekit/react-native-webrtc');
  } catch {
    try {
      return require('react-native-webrtc');
    } catch {
      return null;
    }
  }
}

function loadTelecom(): any | null {
  try {
    return require('expo-callkit-telecom');
  } catch {
    return null;
  }
}

/**
 * 1:1 calls. The caller is the only offerer (including ICE restarts) and only offers after the
 * callee accepts. Candidates are queued until the remote description is set. Native call UI
 * (CallKit / Core-Telecom) is used when the development build includes it; Expo Go can message
 * but cannot place calls.
 */
class CallService {
  private static instance: CallService;
  private webrtc: any = null;
  private telecom: any = null;
  private pc: any = null;
  private peerReady: Promise<void> | null = null;
  private localStream: any = null;
  private remoteStream: any = null;
  private callId: string | null = null;
  private systemSessionId: string | null = null;
  private answerRequestId: string | null = null;
  private role: 'caller' | 'callee' | null = null;
  private accepted = false;
  private answered = false;
  private offerSent = false;
  private iceServers: IceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];
  private pendingCandidates: any[] = [];
  private remoteDescriptionSet = false;
  private makingOffer = false;
  private signalChain: Promise<void> = Promise.resolve();
  private endedCallIds = new Set<string>();
  private callback: ((state: CallState) => void) | null = null;
  private subscriptions: Array<() => void> = [];
  private telecomSubscriptions: Array<{ remove(): void }> = [];
  private appStateSubscription: { remove(): void } | null = null;
  private state: CallState = this.initialState();

  private initialState(): CallState {
    return { isInCall: false, isIncoming: false, isOutgoing: false, callType: 'audio', isConnected: false, isMuted: false, isVideoOff: false, isSpeaker: false };
  }

  static getInstance() {
    if (!CallService.instance) CallService.instance = new CallService();
    return CallService.instance;
  }

  private setState(patch: Partial<CallState>) {
    this.state = { ...this.state, ...patch };
    this.callback?.(this.state);
  }

  setCallStateCallback(callback: (state: CallState) => void) {
    this.callback = callback;
    callback(this.state);
  }

  getCurrentCallState() {
    return this.state;
  }

  async initialize(_userId: string) {
    this.webrtc = loadWebRTC();
    this.telecom = loadTelecom();
    this.subscriptions.forEach((off) => off());
    this.subscriptions = [];
    const on = (event: string, handler: (data: any) => void) => this.subscriptions.push(realtime.on(event, handler));
    on('call:incoming', (data) => this.onIncoming(data));
    on('call:ringing', (data) => { if (data?.callId === this.callId) this.setState({ statusText: 'Ringing' }); });
    on('call:accepted', (data) => { if (data?.callId === this.callId) this.onAccepted().catch((error) => this.fail(error)); });
    on('call:connected', (data) => {
      if (data?.callId === this.callId) this.setState({ isConnected: true, statusText: 'Connected', callStartTime: this.state.callStartTime ?? new Date() });
    });
    on('call:ended', (data) => this.onEnded(data?.callId, data?.reason));
    on('call:signal', (data) => {
      this.signalChain = this.signalChain.then(() => this.onSignal(data)).catch(() => {});
    });
    on('call:peer-reconnecting', (data) => { if (data?.callId === this.callId) this.setState({ statusText: 'Reconnecting' }); });
    on('call:peer-reconnected', (data) => { if (data?.callId === this.callId) this.setState({ statusText: 'Connected' }); });
    on('call:resume', (data) => this.onResume(data).catch((error) => this.fail(error)));
    on('call:answered-elsewhere', (data) => {
      if (data?.callId !== this.callId) return;
      this.reportSystemEnded('answeredElsewhere');
      this.finish('Answered on another device');
    });
    on('connection', (data) => { if (data?.connected) this.restartIce(); });

    if (this.telecom) {
      this.telecomSubscriptions.forEach((sub) => sub.remove());
      const Calls = this.telecom;
      this.telecomSubscriptions = [
        Calls.addIncomingCallReportedListener?.((event: any) => {
          if (this.role === 'callee' && !this.systemSessionId) this.systemSessionId = event.id;
        }),
        Calls.addCallAnsweredListener?.((event: any) => {
          this.systemSessionId = event.id;
          this.answerRequestId = event.requestId;
          this.answerFromSystem(event).catch((error) => this.fail(error));
        }),
        Calls.addCallEndedListener?.((event: any) => this.onSystemEnded(event)),
        Calls.addSetMutedActionListener?.((event: any) => this.applyMute(!!event.muted)),
        Calls.addOutgoingCallStartedListener?.((event: any) => {
          this.systemSessionId = event.id;
          this.beginMedia().catch((error) => this.fail(error));
        }),
      ].filter(Boolean);
    }
    this.appStateSubscription?.remove();
    this.appStateSubscription = AppState.addEventListener('change', (next) => {
      if (next === 'active' && this.callId && this.pc) this.restartIce();
    });
  }

  private ensureNative(): boolean {
    if (this.webrtc) return true;
    this.setState({ ...this.initialState(), unavailable: 'Voice and video calls need the Infliq development build. Messaging works in Expo Go.' });
    return false;
  }

  async initiateCall(remoteUser: CallUser, callType: 'audio' | 'video') {
    if (!this.ensureNative()) return false;
    if (this.callId) return false;
    const callId = newClientMessageId();
    this.callId = callId;
    this.role = 'caller';
    this.setState({ isInCall: true, isOutgoing: true, callType, remoteUser, isSpeaker: callType === 'video', statusText: 'Calling', unavailable: undefined });
    try {
      if (this.telecom?.startOutgoingCall) {
        this.systemSessionId = await this.telecom.startOutgoingCall({ id: remoteUser.id, displayName: remoteUser.name }, { hasVideo: callType === 'video' });
      }
      await realtime.call('call:invite', { callId, calleeId: remoteUser.id, media: callType });
      await this.beginMedia();
      return true;
    } catch (error: any) {
      if (this.callId === callId) {
        realtime.call('call:end', { callId, reason: 'failed' }).catch(() => {});
        this.reportSystemEnded('failed');
        this.finish(error?.code === 'BUSY' ? 'Busy' : error?.code === 'BLOCKED' ? 'Unavailable' : error?.message || 'Call failed');
      }
      return false;
    }
  }

  private async onIncoming(data: { callId: string; media: 'audio' | 'video'; caller: RealtimeProfile }) {
    if (this.endedCallIds.has(data.callId)) return;
    if (this.callId && this.callId !== data.callId) return;
    const remoteUser = { id: data.caller.id, name: data.caller.name || data.caller.username, avatar: data.caller.avatar || '' };
    this.callId = data.callId;
    this.role = 'callee';
    if (this.answered) {
      this.setState({ callType: data.media, remoteUser });
      return;
    }
    this.setState({ isIncoming: true, callType: data.media, remoteUser, isSpeaker: data.media === 'video', statusText: data.media === 'video' ? 'Incoming video call' : 'Incoming voice call' });
    realtime.call('call:ringing', { callId: data.callId }).catch(() => {});
    if (!this.telecom?.reportIncomingCall) return;
    const existing = await this.telecom.getActiveCallSession?.().catch(() => null);
    if (existing?.incomingCallEvent?.serverCallId === data.callId) {
      this.systemSessionId = existing.id;
      return;
    }
    await this.telecom.reportIncomingCall({
      eventId: data.callId,
      serverCallId: data.callId,
      hasVideo: data.media === 'video',
      startedAt: new Date().toISOString(),
      caller: { id: data.caller.id, displayName: remoteUser.name, avatarUrl: remoteUser.avatar },
    }).catch(() => {});
  }

  /** The user answered from the system UI, possibly after a VoIP push launched the app. */
  private async answerFromSystem(event: any) {
    if (!this.callId) {
      const session = await this.telecom?.getActiveCallSession?.().catch(() => null);
      const serverCallId = session?.id === event.id ? session?.incomingCallEvent?.serverCallId : undefined;
      if (serverCallId) {
        this.callId = serverCallId;
        this.role = 'callee';
        const caller = session.incomingCallEvent.caller;
        this.setState({
          callType: session.incomingCallEvent.hasVideo ? 'video' : 'audio',
          remoteUser: caller ? { id: caller.id, name: caller.displayName || 'Infliq', avatar: caller.avatarUrl || '' } : this.state.remoteUser,
        });
      }
    }
    await this.acceptCall();
  }

  async answerCall() {
    if (!this.callId || !this.ensureNative()) return false;
    if (this.telecom?.answerCall && this.systemSessionId && !this.answerRequestId) {
      // The system confirms through the answered listener, which runs acceptCall.
      try {
        await this.telecom.answerCall(this.systemSessionId);
        return true;
      } catch { /* fall back to answering without the system UI */ }
    }
    return this.acceptCall();
  }

  private async acceptCall() {
    const callId = this.callId;
    if (!callId || this.answered || !this.ensureNative()) return !!callId;
    this.answered = true;
    this.setState({ isIncoming: false, isInCall: true, statusText: 'Connecting' });
    try {
      if (!(await realtime.waitUntilConnected(10000))) throw new Error('No connection to Infliq');
      const ready = this.preparePeer();
      await realtime.call('call:accept', { callId });
      await ready;
      return true;
    } catch (error: any) {
      if (this.callId === callId) {
        realtime.call('call:end', { callId, reason: 'failed' }).catch(() => {});
        if (this.systemSessionId && this.answerRequestId) this.telecom?.failIncomingCallConnected?.(this.systemSessionId, this.answerRequestId).catch?.(() => {});
        else this.reportSystemEnded('failed');
        this.finish(error?.message || 'Could not answer');
      }
      return false;
    }
  }

  rejectCall() {
    if (this.callId) realtime.call('call:reject', { callId: this.callId }).catch(() => {});
    if (this.systemSessionId) this.telecom?.endCall?.(this.systemSessionId).catch?.(() => {});
    this.finish('Declined');
  }

  endCall() {
    if (this.callId) realtime.call('call:end', { callId: this.callId }).catch(() => {});
    if (this.systemSessionId) this.telecom?.endCall?.(this.systemSessionId).catch?.(() => {});
    this.finish('Call ended');
  }

  /** The system UI ended the call (end button, decline on the lock screen, or the OS). */
  private async onSystemEnded(event: any) {
    const serverCallId: string | undefined = event?.session?.incomingCallEvent?.serverCallId;
    const callId = this.callId || (serverCallId && !this.endedCallIds.has(serverCallId) ? serverCallId : null);
    if (!callId || this.endedCallIds.has(callId)) return;
    this.finish(this.state.isConnected ? 'Call ended' : 'Declined');
    if (await realtime.waitUntilConnected(8000)) {
      realtime.call('call:end', { callId }).catch(() => {});
    }
  }

  private async onAccepted() {
    this.accepted = true;
    this.setState({ statusText: 'Connecting' });
    if (this.role !== 'caller') return;
    await this.preparePeer();
    await this.sendOffer(false);
  }

  private async beginMedia() {
    await this.preparePeer();
    if (this.role === 'caller' && this.accepted) await this.sendOffer(false);
  }

  private preparePeer(): Promise<void> {
    if (!this.webrtc) return Promise.resolve();
    if (!this.peerReady) {
      const callId = this.callId;
      this.peerReady = this.createPeer().catch((error) => {
        if (this.callId === callId) this.peerReady = null;
        throw error;
      });
    }
    return this.peerReady;
  }

  private async createPeer() {
    try {
      const turn = await messagingAPI.turn();
      if (turn.iceServers?.length) this.iceServers = turn.iceServers;
    } catch { /* STUN only */ }
    const { RTCPeerConnection, mediaDevices, MediaStream } = this.webrtc;
    const constraints = { audio: true, video: this.state.callType === 'video' ? { facingMode: 'user' } : false };
    const localStream = await mediaDevices.getUserMedia(constraints);
    if (!this.callId) {
      localStream.getTracks().forEach((track: any) => track.stop());
      return;
    }
    const pc = new RTCPeerConnection({ iceServers: this.iceServers });
    this.pc = pc;
    this.localStream = localStream;
    this.remoteStream = new MediaStream();
    pc.addEventListener('track', (event: any) => {
      const tracks = event.streams?.[0]?.getTracks?.() ?? (event.track ? [event.track] : []);
      tracks.forEach((track: any) => {
        if (!this.remoteStream.getTracks().some((t: any) => t.id === track.id)) this.remoteStream.addTrack(track);
      });
      this.setState({ remoteStream: this.remoteStream });
    });
    pc.addEventListener('icecandidate', (event: any) => {
      if (event.candidate && this.callId) realtime.call('call:signal', { callId: this.callId, type: 'candidate', payload: event.candidate }).catch(() => {});
    });
    pc.addEventListener('connectionstatechange', () => {
      if (this.pc !== pc) return;
      const connection = pc.connectionState;
      if (connection === 'connected' && this.callId) {
        realtime.call('call:connected', { callId: this.callId }).catch(() => {});
        this.setState({ isConnected: true, statusText: 'Connected', callStartTime: this.state.callStartTime ?? new Date() });
        if (this.role === 'caller' && this.systemSessionId) this.telecom?.reportOutgoingCallConnected?.(this.systemSessionId).catch?.(() => {});
        if (this.answerRequestId) {
          this.telecom?.fulfillIncomingCallConnected?.(this.answerRequestId).catch?.(() => {});
          this.answerRequestId = null;
        }
      }
      if (connection === 'failed') this.restartIce();
    });
    localStream.getTracks().forEach((track: any) => pc.addTrack(track, localStream));
    this.setState({ localStream });
  }

  private async sendOffer(iceRestart: boolean) {
    if (!this.pc || this.role !== 'caller' || this.makingOffer || !this.callId) return;
    if (!iceRestart && this.offerSent) return;
    this.makingOffer = true;
    this.offerSent = true;
    try {
      const offer = await this.pc.createOffer(iceRestart ? { iceRestart: true } : {});
      await this.pc.setLocalDescription(offer);
      await realtime.call('call:signal', { callId: this.callId, type: 'offer', payload: this.pc.localDescription });
    } catch (error) {
      if (!iceRestart) this.offerSent = false;
      throw error;
    } finally {
      this.makingOffer = false;
    }
  }

  private async onSignal(data: { callId: string; type: string; payload: any }) {
    if (!data || data.callId !== this.callId) return;
    if (this.peerReady) await this.peerReady.catch(() => {});
    if (!this.pc || data.callId !== this.callId) return;
    if (data.type === 'offer' && this.role === 'callee') {
      await this.pc.setRemoteDescription(data.payload);
      this.remoteDescriptionSet = true;
      await this.flushCandidates();
      const answer = await this.pc.createAnswer();
      await this.pc.setLocalDescription(answer);
      await realtime.call('call:signal', { callId: this.callId, type: 'answer', payload: this.pc.localDescription });
    } else if (data.type === 'answer' && this.role === 'caller') {
      await this.pc.setRemoteDescription(data.payload);
      this.remoteDescriptionSet = true;
      await this.flushCandidates();
    } else if (data.type === 'candidate') {
      if (!this.remoteDescriptionSet) this.pendingCandidates.push(data.payload);
      else await this.pc.addIceCandidate(data.payload).catch(() => {});
    } else if (data.type === 'restart-request' && this.role === 'caller') {
      await this.sendOffer(true);
    }
  }

  private async flushCandidates() {
    const queued = this.pendingCandidates.splice(0);
    for (const candidate of queued) await this.pc.addIceCandidate(candidate).catch(() => {});
  }

  private restartIce() {
    if (!this.callId || !this.pc) return;
    const ice = this.pc.iceConnectionState;
    if (!this.state.isConnected && ice !== 'failed' && ice !== 'disconnected') return;
    if (this.role === 'caller' && this.accepted && this.offerSent) this.sendOffer(true).catch(() => {});
    else if (this.role === 'callee' && this.answered) realtime.call('call:signal', { callId: this.callId, type: 'restart-request', payload: {} }).catch(() => {});
  }

  private async onResume(data: any) {
    if (!data?.callId || this.endedCallIds.has(data.callId)) return;
    if (this.callId && this.callId !== data.callId) return;
    this.callId = data.callId;
    this.role = data.role;
    this.accepted = data.state === 'accepted' || data.state === 'connected';
    this.answered = this.role === 'callee';
    this.setState({ isInCall: true, isIncoming: false, callType: data.media, statusText: 'Reconnecting' });
    const hadPeer = !!this.pc;
    await this.preparePeer();
    if (this.role === 'caller' && this.accepted) await this.sendOffer(hadPeer);
    else if (this.role === 'callee' && data.state === 'connected') {
      realtime.call('call:signal', { callId: this.callId, type: 'restart-request', payload: {} }).catch(() => {});
    }
  }

  private onEnded(callId: string | undefined, reason?: string) {
    if (!callId || callId !== this.callId) return;
    const text = reason === 'missed' ? 'Missed call' : reason === 'busy' ? 'Busy' : reason === 'rejected' ? 'Declined' : reason === 'failed' ? 'Call failed' : 'Call ended';
    this.reportSystemEnded(
      reason === 'failed' ? 'failed'
        : !this.state.isConnected && ['missed', 'rejected', 'busy', 'cancelled'].includes(reason || '') ? 'unanswered'
          : 'remoteEnded',
    );
    this.finish(text);
  }

  private reportSystemEnded(reason: 'failed' | 'remoteEnded' | 'unanswered' | 'answeredElsewhere') {
    if (this.systemSessionId) this.telecom?.reportCallEnded?.(this.systemSessionId, reason).catch?.(() => {});
  }

  private fail(error: any) {
    if (!this.callId) return;
    realtime.call('call:end', { callId: this.callId, reason: 'failed' }).catch(() => {});
    this.reportSystemEnded('failed');
    this.finish(error?.message || 'Call failed');
  }

  toggleMute() {
    this.applyMute(!this.state.isMuted);
    if (this.systemSessionId) this.telecom?.setMuted?.(this.systemSessionId, this.state.isMuted).catch?.(() => {});
  }

  private applyMute(muted: boolean) {
    this.localStream?.getAudioTracks?.().forEach((track: any) => { track.enabled = !muted; });
    this.setState({ isMuted: muted });
  }

  toggleVideo() {
    const off = !this.state.isVideoOff;
    this.localStream?.getVideoTracks?.().forEach((track: any) => { track.enabled = !off; });
    this.setState({ isVideoOff: off });
    if (this.systemSessionId) this.telecom?.reportVideo?.(this.systemSessionId, !off).catch?.(() => {});
  }

  switchCamera() {
    const track = this.localStream?.getVideoTracks?.()[0];
    track?._switchCamera?.();
  }

  async toggleSpeaker() {
    if (!this.telecom?.setAudioSessionPortOverride) return;
    const next = !this.state.isSpeaker;
    this.telecom.setAudioSessionPortOverride(next);
    this.setState({ isSpeaker: next });
  }

  private finish(statusText: string) {
    if (this.callId) {
      this.endedCallIds.add(this.callId);
      if (this.endedCallIds.size > 50) this.endedCallIds.delete(this.endedCallIds.values().next().value as string);
    }
    this.localStream?.getTracks?.().forEach((track: any) => track.stop());
    this.pc?.close?.();
    this.pc = null;
    this.peerReady = null;
    this.localStream = null;
    this.remoteStream = null;
    this.callId = null;
    this.systemSessionId = null;
    this.answerRequestId = null;
    this.role = null;
    this.accepted = false;
    this.answered = false;
    this.offerSent = false;
    this.makingOffer = false;
    this.pendingCandidates = [];
    this.remoteDescriptionSet = false;
    this.setState({ ...this.initialState(), statusText });
    setTimeout(() => { if (!this.callId) this.setState(this.initialState()); }, 1500);
  }
}

export default CallService;
