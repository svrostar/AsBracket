import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, MonitorPlay, Radio, Square, Tv } from 'lucide-react';
import {
  publishLiveFrameToFirestore,
  subscribeLiveFrame,
} from '../services/tournamentService';
import type {
  ArenaStyle,
  BracketMatch,
  LiveBroadcastMeta,
  LiveFrameData,
  MatchFormat,
} from '../types/tournament';
import { ARENA_STYLES } from './EsportsArenaBackdrop';

interface LiveBroadcastPanelProps {
  tournamentId: string;
  tournamentName: string;
  arenaStyle: ArenaStyle;
  matchFormat: MatchFormat;
  matches: BracketMatch[];
  canEdit: boolean;
  isSandbox: boolean;
  broadcasterName: string;
  liveBroadcast?: LiveBroadcastMeta;
  antiLag?: boolean;
  isDark?: boolean;
  onBroadcastStateChange?: (meta: LiveBroadcastMeta | undefined) => Promise<void>;
}

export const LiveBroadcastPanel: React.FC<LiveBroadcastPanelProps> = ({
  tournamentId,
  tournamentName,
  arenaStyle,
  matchFormat,
  matches,
  canEdit,
  isSandbox,
  broadcasterName,
  liveBroadcast,
  antiLag = false,
  isDark = true,
  onBroadcastStateChange,
}) => {
  const [selectedMatchId, setSelectedMatchId] = useState<string>('');
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [broadcastMode, setBroadcastMode] = useState<'screen' | 'scoreboard' | null>(null);
  const [remoteFrame, setRemoteFrame] = useState<LiveFrameData | null>(null);
  const [localFramePreview, setLocalFramePreview] = useState<string | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasLoopRef = useRef<number | null>(null);
  const publishIntervalRef = useRef<number | null>(null);
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);

  const playableMatches = useMemo(() => {
    return matches.filter(
      (m) => m.teamA && m.teamB && !m.teamA.isBye && !m.teamB.isBye
    );
  }, [matches]);

  const activeMatch = useMemo(() => {
    return (
      playableMatches.find((m) => m.id === selectedMatchId) ||
      playableMatches.find((m) => m.status === 'pending') ||
      playableMatches[0] ||
      null
    );
  }, [playableMatches, selectedMatchId]);

  const activeMatchLabel = activeMatch
    ? `${activeMatch.id.toUpperCase()}: ${activeMatch.teamA?.name ?? 'TBD'} vs ${activeMatch.teamB?.name ?? 'TBD'}`
    : tournamentName;

  // Bind local MediaStream to <video>
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  // Listen to BroadcastChannel (instant same-browser preview across tabs) & Firestore live_frames
  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(`asbracket_live_${tournamentId}`);
      broadcastChannelRef.current = ch;
      ch.onmessage = (event) => {
        const msg = event.data as LiveFrameData | null;
        if (msg && msg.tournamentId === tournamentId) {
          setRemoteFrame(msg);
        }
      };
    }

    let unsubFirestore: (() => void) | undefined;
    if (!isSandbox) {
      unsubFirestore = subscribeLiveFrame(tournamentId, (frame) => {
        setRemoteFrame(frame);
      });
    }

    return () => {
      broadcastChannelRef.current?.close();
      broadcastChannelRef.current = null;
      unsubFirestore?.();
    };
  }, [tournamentId, isSandbox]);

  const stopBroadcast = async () => {
    if (publishIntervalRef.current !== null) {
      window.clearInterval(publishIntervalRef.current);
      publishIntervalRef.current = null;
    }
    if (canvasLoopRef.current !== null) {
      window.cancelAnimationFrame(canvasLoopRef.current);
      canvasLoopRef.current = null;
    }
    if (localStream) {
      localStream.getTracks().forEach((track) => track.stop());
    }
    setLocalStream(null);
    setBroadcastMode(null);
    setLocalFramePreview(null);

    const stoppedPayload: LiveFrameData = {
      tournamentId,
      active: false,
      broadcasterName,
      matchLabel: activeMatchLabel,
      updatedAtMs: Date.now(),
    };
    broadcastChannelRef.current?.postMessage(stoppedPayload);
    if (!isSandbox) {
      await publishLiveFrameToFirestore(stoppedPayload);
    }
    await onBroadcastStateChange?.(undefined);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (publishIntervalRef.current !== null) window.clearInterval(publishIntervalRef.current);
      if (canvasLoopRef.current !== null) window.cancelAnimationFrame(canvasLoopRef.current);
      if (localStream) localStream.getTracks().forEach((t) => t.stop());
    };
  }, [localStream]);

  const startSnapshotPump = (stream: MediaStream, matchLabel: string) => {
    if (publishIntervalRef.current !== null) {
      window.clearInterval(publishIntervalRef.current);
    }

    const captureCanvas = document.createElement('canvas');
    captureCanvas.width = 560;
    captureCanvas.height = 315;
    const ctx = captureCanvas.getContext('2d');

    const pushFrame = () => {
      const videoEl = videoRef.current;
      if (!ctx || !videoEl || videoEl.readyState < 2) return;
      ctx.drawImage(videoEl, 0, 0, captureCanvas.width, captureCanvas.height);
      const frameData = captureCanvas.toDataURL('image/jpeg', 0.52);
      setLocalFramePreview(frameData);
      const payload: LiveFrameData = {
        tournamentId,
        active: true,
        broadcasterName,
        matchLabel,
        frameData,
        updatedAtMs: Date.now(),
      };
      broadcastChannelRef.current?.postMessage(payload);
      if (!isSandbox) {
        void publishLiveFrameToFirestore(payload);
      }
    };

    window.setTimeout(pushFrame, 450);
    const intervalMs = antiLag ? 5000 : 2800;
    publishIntervalRef.current = window.setInterval(pushFrame, intervalMs);

    const videoTrack = stream.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.onended = () => {
        void stopBroadcast();
      };
    }
  };

  const handleStartScreenShare = async () => {
    setShareError(null);
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
      setShareError(
        'Browser atau iframe ini tidak mengizinkan tangkap layar langsung. Gunakan tombol "Siaran Scoreboard Live" di sebelahnya.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          frameRate: antiLag ? 12 : 24,
          width: antiLag ? { ideal: 1280 } : { ideal: 1920 },
        },
        audio: false,
      });
      setLocalStream(stream);
      setBroadcastMode('screen');
      await onBroadcastStateChange?.({
        active: true,
        broadcasterName,
        matchLabel: activeMatchLabel,
        mode: 'screen',
        updatedAtMs: Date.now(),
      });
      startSnapshotPump(stream, activeMatchLabel);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('denied') || msg.toLowerCase().includes('notallowed')) {
        setShareError(
          'Izin berbagi layar dibatalkan atau dibatasi. Anda tetap bisa memakai "Siaran Scoreboard Live".'
        );
      } else {
        setShareError('Gagal memulai tangkap layar. Coba "Siaran Scoreboard Live" untuk pratinjau langsung.');
      }
    }
  };

  const handleStartScoreboardBroadcast = async () => {
    setShareError(null);
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 540;
    const ctx = canvas.getContext('2d');
    if (!ctx || typeof canvas.captureStream !== 'function') {
      setShareError('Perangkat ini tidak mendukung generator siaran canvas.');
      return;
    }

    const palette = ARENA_STYLES[arenaStyle] || ARENA_STYLES.mpl;
    const startTs = Date.now();

    const drawFrame = () => {
      const elapsedSec = Math.floor((Date.now() - startTs) / 1000);
      const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
      const secs = String(elapsedSec % 60).padStart(2, '0');

      ctx.fillStyle = palette.bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Broadcast header stripe
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(40, 36, 880, 68);
      ctx.strokeStyle = palette.accentHex;
      ctx.lineWidth = 2;
      ctx.strokeRect(40, 36, 880, 68);

      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(72, 70, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 22px Outfit, sans-serif';
      ctx.fillText(`LIVE · ${tournamentName}`, 96, 77);

      ctx.fillStyle = palette.accentHex;
      ctx.font = '700 20px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${matchFormat} · ${mins}:${secs}`, 896, 77);
      ctx.textAlign = 'left';

      // Matchup center stage
      const teamAName = activeMatch?.teamA?.name || 'Tim A';
      const teamBName = activeMatch?.teamB?.name || 'Tim B';
      const scoreAText = activeMatch?.scoreA !== null && activeMatch?.scoreA !== undefined ? String(activeMatch.scoreA) : '0';
      const scoreBText = activeMatch?.scoreB !== null && activeMatch?.scoreB !== undefined ? String(activeMatch.scoreB) : '0';

      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(40, 150, 880, 290);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.strokeRect(40, 150, 880, 290);

      ctx.fillStyle = '#FACC15';
      ctx.font = '700 18px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(activeMatchLabel, 480, 198);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 32px Outfit, sans-serif';
      ctx.fillText(teamAName.slice(0, 18), 230, 290);
      ctx.fillText(teamBName.slice(0, 18), 730, 290);

      ctx.fillStyle = palette.accentHex;
      ctx.font = '700 68px monospace';
      ctx.fillText(`${scoreAText} : ${scoreBText}`, 480, 315);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 16px sans-serif';
      ctx.fillText(`Disiarkan oleh @${broadcasterName} · AsBracket Live Broadcast`, 480, 405);
      ctx.textAlign = 'left';

      canvasLoopRef.current = window.requestAnimationFrame(drawFrame);
    };

    drawFrame();
    const stream = canvas.captureStream(antiLag ? 8 : 15);
    setLocalStream(stream);
    setBroadcastMode('scoreboard');
    await onBroadcastStateChange?.({
      active: true,
      broadcasterName,
      matchLabel: activeMatchLabel,
      mode: 'scoreboard',
      updatedAtMs: Date.now(),
    });
    startSnapshotPump(stream, activeMatchLabel);
  };

  const handleFullscreen = () => {
    if (containerRef.current && containerRef.current.requestFullscreen) {
      void containerRef.current.requestFullscreen();
    }
  };

  const isStreamingLocally = Boolean(localStream);
  const isRemoteLive = Boolean((remoteFrame && remoteFrame.active) || liveBroadcast?.active);

  // Spectators only see this section when the organizer/editor is actively sharing
  if (!canEdit && !isRemoteLive) {
    return null;
  }

  return (
    <section
      aria-label="Preview Live Pertandingan"
      className={`rounded-xl border overflow-hidden ${
        isDark
          ? 'bg-slate-950/90 border-slate-800 text-slate-100'
          : 'bg-white border-slate-200 text-slate-900'
      }`}
    >
      <div
        className={`px-5 py-4 border-b flex flex-col md:flex-row md:items-center justify-between gap-3 ${
          isDark ? 'border-slate-800' : 'border-slate-200'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
              isStreamingLocally || isRemoteLive
                ? 'bg-red-500/15 border-red-500/40 text-red-400'
                : isDark
                  ? 'bg-slate-900 border-slate-700 text-slate-300'
                  : 'bg-slate-100 border-slate-200 text-slate-600'
            }`}
          >
            <Tv className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base font-bold truncate">
                Preview Live Pertandingan
              </h2>
              {(isStreamingLocally || isRemoteLive) && (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-red-400">
                  <Radio className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>LIVE</span>
                </span>
              )}
            </div>
            <p className={`text-xs truncate ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {isStreamingLocally
                ? `Anda sedang berbagi layar (${broadcastMode === 'scoreboard' ? 'Scoreboard Broadcast' : 'Layar Pertandingan'}) · ${activeMatchLabel}`
                : isRemoteLive
                  ? `Disiarkan oleh @${remoteFrame?.broadcasterName || liveBroadcast?.broadcasterName || 'penyelenggara'} · ${remoteFrame?.matchLabel || liveBroadcast?.matchLabel || tournamentName}`
                  : 'Bagikan layar pertandingan agar penonton melihat live stream di bawah bracket.'}
            </p>
          </div>
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {playableMatches.length > 0 && !isStreamingLocally && (
              <select
                aria-label="Pilih pertandingan untuk live"
                value={activeMatch?.id || ''}
                onChange={(e) => setSelectedMatchId(e.target.value)}
                className={`px-3 py-2 text-xs rounded-lg border max-w-[220px] ${
                  isDark
                    ? 'bg-slate-900 border-slate-700 text-slate-200'
                    : 'bg-white border-slate-300 text-slate-800'
                }`}
              >
                {playableMatches.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.id.toUpperCase()} · {m.teamA?.name} vs {m.teamB?.name}
                  </option>
                ))}
              </select>
            )}

            {isStreamingLocally ? (
              <button
                type="button"
                onClick={() => void stopBroadcast()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 whitespace-nowrap"
              >
                <Square className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Hentikan Berbagi Layar</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void handleStartScreenShare()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 whitespace-nowrap"
                >
                  <MonitorPlay className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Bagikan Layar Live</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleStartScoreboardBroadcast()}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border whitespace-nowrap ${
                    isDark
                      ? 'bg-slate-900 text-slate-200 border-slate-700 hover:bg-slate-800'
                      : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <Radio className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                  <span>Siaran Scoreboard</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {shareError && (
        <div className="px-5 py-3 bg-amber-500/10 border-b border-amber-500/30 text-xs text-amber-200">
          {shareError}
        </div>
      )}

      {(isStreamingLocally || isRemoteLive) && (
        <div
          ref={containerRef}
          className="relative bg-black aspect-video max-h-[420px] w-full flex items-center justify-center overflow-hidden"
        >
          {isStreamingLocally ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-contain"
            />
          ) : remoteFrame?.frameData || localFramePreview ? (
            <img
              src={remoteFrame?.frameData || localFramePreview || ''}
              alt={`Siaran live ${tournamentName}`}
              className="w-full h-full object-contain"
            />
          ) : (
            <div className="text-center p-6 space-y-2 text-slate-300">
              <Radio className="w-8 h-8 text-red-400 mx-auto" aria-hidden="true" />
              <p className="text-sm font-semibold">Siaran Live Aktif</p>
              <p className="text-xs text-slate-400">
                Menunggu frame siaran terbaru dari penyelenggara...
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={handleFullscreen}
            aria-label="Layar penuh preview live"
            className="absolute bottom-3 right-3 p-2 rounded-lg bg-slate-900/80 text-white border border-slate-700 hover:bg-slate-800"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      )}
    </section>
  );
};
