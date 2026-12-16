'use client';

import { useRef, useEffect } from 'react';

export type RecorderState = 'idle' | 'recording' | 'stopped';

export class AudioRecorder {
  stream: MediaStream | null = null;
  recorder: MediaRecorder | null = null;
  chunks: Blob[] = [];
  startedAt = 0;
  state: RecorderState = 'idle';

  static async pickMimeType(): Promise<string> {
    const candidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
      'audio/mpeg',
    ];
    for (const c of candidates) {
      if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c)) {
        return c;
      }
    }
    return '';
  }

  async start() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.stream = stream;
    const mimeType = await AudioRecorder.pickMimeType();
    this.recorder = new MediaRecorder(stream, {
      ...(mimeType ? { mimeType } : {}),
      audioBitsPerSecond: 32000,
    });
    this.chunks = [];
    this.recorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.chunks.push(e.data);
    };
    this.recorder.start(1000);
    this.startedAt = Date.now();
    this.state = 'recording';
  }

  get elapsedSec(): number {
    return Math.round((Date.now() - this.startedAt) / 1000);
  }

  // True when the underlying stream track has ended (permission revoked or error)
  get trackEnded(): boolean {
    const tracks = this.stream?.getAudioTracks() || [];
    if (tracks.length === 0) return true;
    return tracks.every((t) => t.readyState !== 'live');
  }

  stop(): Promise<{ blob: Blob; durationSec: number } | null> {
    return new Promise((resolve) => {
      if (!this.recorder || this.state !== 'recording') {
        resolve(null);
        return;
      }
      const durationSec = this.elapsedSec;
      this.recorder.onstop = () => {
        const mimeType = this.recorder?.mimeType || 'audio/webm';
        const blob = new Blob(this.chunks, { type: mimeType });
        this.state = 'stopped';
        this.stream?.getTracks().forEach((t) => t.stop());
        this.stream = null;
        resolve({ blob, durationSec });
      };
      this.recorder.stop();
    });
  }

  dispose() {
    try {
      if (this.recorder && this.recorder.state === 'recording') this.recorder.stop();
    } catch {
      // ignore
    }
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.state = 'stopped';
  }
}

export function useRecorderOnEnded(
  recorderRef: React.RefObject<AudioRecorder | null>,
  onEnded: () => void,
  enabled: boolean
) {
  useEffect(() => {
    if (!enabled) return;
    const interval = setInterval(() => {
      const rec = recorderRef.current;
      if (rec && rec.state === 'recording' && rec.trackEnded) {
        onEnded();
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [recorderRef, onEnded, enabled]);
}
