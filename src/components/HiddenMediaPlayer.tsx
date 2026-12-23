import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  ArrowLeft,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  Volume1,
  VolumeX,
  Music,
  Disc3,
  FolderOpen,
  RefreshCw,
  Upload,
  Search,
  Trash2,
} from 'lucide-react';

export interface MediaTrack {
  id: string;
  title: string;
  artist: string;
  album?: string;
  fileName: string;
  fileSize: number;
  addedAt: number;
  isBundled: boolean;
  url: string;
  coverUrl?: string;
}

type RepeatMode = 'off' | 'all' | 'one';

const PREFS_KEY = 'matrayan_hidden_player_prefs_v1';
const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2];

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function parseLocalName(fileName: string): { title: string; artist: string } {
  const base = fileName.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim();
  const dashIdx = base.indexOf(' - ');
  if (dashIdx > 0 && dashIdx < base.length - 3) {
    return {
      artist: base.slice(0, dashIdx).trim(),
      title: base.slice(dashIdx + 3).trim(),
    };
  }
  return { artist: 'Local File', title: base || fileName };
}

interface HiddenMediaPlayerProps {
  onExit: () => void;
}

export const HiddenMediaPlayer: React.FC<HiddenMediaPlayerProps> = ({ onExit }) => {
  const [bundledTracks, setBundledTracks] = useState<MediaTrack[]>([]);
  const [localTracks, setLocalTracks] = useState<MediaTrack[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [playbackRate, setPlaybackRate] = useState<number>(1);

  const [volume, setVolume] = useState<number>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      return typeof saved.volume === 'number' ? Math.min(1, Math.max(0, saved.volume)) : 0.85;
    } catch {
      return 0.85;
    }
  });
  const [isMuted, setIsMuted] = useState(false);
  const [isShuffle, setIsShuffle] = useState<boolean>(() => {
    try {
      return Boolean(JSON.parse(localStorage.getItem(PREFS_KEY) || '{}').shuffle);
    } catch {
      return false;
    }
  });
  const [repeatMode, setRepeatMode] = useState<RepeatMode>(() => {
    try {
      const r = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}').repeat;
      return r === 'all' || r === 'one' ? r : 'all';
    } catch {
      return 'all';
    }
  });

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const localUrlsRef = useRef<string[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const rafRef = useRef<number | null>(null);

  const isDesktop = typeof window !== 'undefined' && Boolean(window.desktopApp?.isDesktop);

  // Persist player preferences
  useEffect(() => {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({ volume, shuffle: isShuffle, repeat: repeatMode })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [volume, isShuffle, repeatMode]);

  const loadBundledSongs = useCallback(async () => {
    if (!isDesktop) return;
    setIsLoading(true);
    try {
      const res = await fetch('/__bundled-songs__/list', { cache: 'no-store' });
      if (!res.ok) return;
      const list = (await res.json()) as MediaTrack[];
      if (Array.isArray(list)) {
        setBundledTracks(list);
      }
    } catch {
      // Offline desktop fallback
    } finally {
      setIsLoading(false);
    }
  }, [isDesktop]);

  useEffect(() => {
    loadBundledSongs();
  }, [loadBundledSongs]);

  // Cleanup object URLs, audio, and Web Audio context on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.src = '';
      }
      localUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      localUrlsRef.current = [];
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const allTracks = useMemo(() => [...bundledTracks, ...localTracks], [bundledTracks, localTracks]);

  const filteredTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allTracks;
    return allTracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        (t.album || '').toLowerCase().includes(q) ||
        t.fileName.toLowerCase().includes(q)
    );
  }, [allTracks, searchQuery]);

  // Select first track automatically once loaded
  useEffect(() => {
    if (!currentTrackId && allTracks.length > 0) {
      setCurrentTrackId(allTracks[0].id);
    }
  }, [allTracks, currentTrackId]);

  const currentIndex = useMemo(
    () => allTracks.findIndex((t) => t.id === currentTrackId),
    [allTracks, currentTrackId]
  );
  const currentTrack = currentIndex >= 0 ? allTracks[currentIndex] : null;

  // Keep volume & playback rate synced
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = isMuted ? 0 : volume;
  }, [volume, isMuted]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = playbackRate;
  }, [playbackRate]);

  const ensureAnalyser = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      if (!audioCtxRef.current) {
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return;
        const ctx = new Ctx();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.82;
        const source = ctx.createMediaElementSource(audio);
        source.connect(analyser);
        analyser.connect(ctx.destination);
        audioCtxRef.current = ctx;
        analyserRef.current = analyser;
        sourceNodeRef.current = source;
      }
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
    } catch {
      // Ignore if MediaElementSource cannot attach
    }
  }, []);

  // Load new source when currentTrack changes
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    setAudioError(null);
    setCurrentTime(0);
    setDuration(0);

    if (!currentTrack) {
      audio.pause();
      audio.removeAttribute('src');
      setIsPlaying(false);
      return;
    }

    audio.src = currentTrack.url;
    audio.playbackRate = playbackRate;
    audio.volume = isMuted ? 0 : volume;
    audio.load();
    if (isPlaying) {
      ensureAnalyser();
      audio.play().catch(() => {
        setIsPlaying(false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTrack?.id]);

  // Live spectrum equalizer canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bars = 40;
    const data = new Uint8Array(64);

    const draw = (time: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const analyser = analyserRef.current;
      let hasSignal = false;
      if (analyser && isPlaying) {
        analyser.getByteFrequencyData(data);
        for (let i = 0; i < bars; i++) {
          if (data[i] > 2) {
            hasSignal = true;
            break;
          }
        }
      }

      const gap = 4;
      const barWidth = Math.max(2, (w - gap * (bars - 1)) / bars);

      for (let i = 0; i < bars; i++) {
        let ratio: number;
        if (hasSignal) {
          ratio = Math.max(0.06, data[i] / 255);
        } else if (isPlaying) {
          const wave =
            Math.sin(time * 0.006 + i * 0.45) * 0.35 +
            Math.sin(time * 0.011 - i * 0.28) * 0.25 +
            0.42;
          ratio = Math.max(0.08, Math.min(0.85, wave * 0.65));
        } else {
          ratio = 0.07 + 0.03 * Math.sin(i * 0.45);
        }

        const barH = Math.max(3, ratio * (h - 4));
        const x = i * (barWidth + gap);
        const y = h - barH;

        const grad = ctx.createLinearGradient(0, y, 0, h);
        grad.addColorStop(0, isPlaying ? '#2dd4bf' : 'rgba(148,163,184,0.35)');
        grad.addColorStop(1, isPlaying ? 'rgba(14,165,233,0.45)' : 'rgba(148,163,184,0.12)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barH, 3);
        ctx.fill();
      }

      rafRef.current = requestAnimationFrame(draw);
    };

    rafRef.current = requestAnimationFrame(draw);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      ensureAnalyser();
      setAudioError(null);
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {
          setAudioError('Could not play this audio file format.');
          setIsPlaying(false);
        });
    }
  }, [currentTrack, isPlaying, ensureAnalyser]);

  const playTrack = useCallback(
    (track: MediaTrack) => {
      if (track.id === currentTrackId) {
        togglePlay();
        return;
      }
      setCurrentTrackId(track.id);
      setIsPlaying(true);
    },
    [currentTrackId, togglePlay]
  );

  const handleNext = useCallback(
    (fromEnded = false) => {
      if (allTracks.length === 0) return;
      if (fromEnded && repeatMode === 'one') {
        const audio = audioRef.current;
        if (audio) {
          audio.currentTime = 0;
          audio.play().catch(() => {});
        }
        return;
      }

      if (isShuffle && allTracks.length > 1) {
        let nextIdx = currentIndex;
        while (nextIdx === currentIndex) {
          nextIdx = Math.floor(Math.random() * allTracks.length);
        }
        setCurrentTrackId(allTracks[nextIdx].id);
        setIsPlaying(true);
        return;
      }

      const isLast = currentIndex >= allTracks.length - 1;
      if (fromEnded && isLast && repeatMode === 'off') {
        setIsPlaying(false);
        return;
      }

      const nextIdx = (currentIndex + 1) % allTracks.length;
      setCurrentTrackId(allTracks[nextIdx].id);
      setIsPlaying(true);
    },
    [allTracks, currentIndex, isShuffle, repeatMode]
  );

  const handlePrev = useCallback(() => {
    if (allTracks.length === 0) return;
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    const prevIdx = (currentIndex - 1 + allTracks.length) % allTracks.length;
    setCurrentTrackId(allTracks[prevIdx].id);
    setIsPlaying(true);
  }, [allTracks, currentIndex]);

  const handleSeek = (value: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(duration) || duration <= 0) return;
    const next = Math.min(duration, Math.max(0, value));
    audio.currentTime = next;
    setCurrentTime(next);
  };

  const handleAddLocalFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const added: MediaTrack[] = files.map((file, idx) => {
      const url = URL.createObjectURL(file);
      localUrlsRef.current.push(url);
      const parsed = parseLocalName(file.name);
      return {
        id: `local::${Date.now()}_${idx}_${file.name}`,
        title: parsed.title,
        artist: parsed.artist,
        fileName: file.name,
        fileSize: file.size,
        addedAt: Date.now(),
        isBundled: false,
        url,
      };
    });

    setLocalTracks((prev) => [...prev, ...added]);
    if (!currentTrackId && added.length > 0) {
      setCurrentTrackId(added[0].id);
    }
    e.target.value = '';
  };

  const handleRemoveLocalTrack = (id: string) => {
    setLocalTracks((prev) => {
      const target = prev.find((t) => t.id === id);
      if (target) {
        URL.revokeObjectURL(target.url);
        localUrlsRef.current = localUrlsRef.current.filter((u) => u !== target.url);
      }
      return prev.filter((t) => t.id !== id);
    });
    if (currentTrackId === id) {
      setCurrentTrackId(null);
      setIsPlaying(false);
    }
  };

  const handleCycleRepeat = () => {
    setRepeatMode((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  };

  const handleCycleSpeed = () => {
    const idx = SPEED_OPTIONS.indexOf(playbackRate);
    setPlaybackRate(SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length]);
  };

  const handleOpenFolder = async () => {
    if (window.desktopApp?.openSongsFolder) {
      await window.desktopApp.openSongsFolder();
    }
  };

  const handleExit = useCallback(() => {
    const audio = audioRef.current;
    if (audio) audio.pause();
    setIsPlaying(false);
    onExit();
  }, [onExit]);

  // Keyboard controls inside hidden player
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        if (e.key === 'Escape') {
          (target as HTMLInputElement).blur();
        }
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        handleExit();
      } else if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleSeek(currentTime + 5);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleSeek(currentTime - 5);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setIsMuted(false);
        setVolume((v) => Math.min(1, Number((v + 0.05).toFixed(2))));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setVolume((v) => Math.max(0, Number((v - 0.05).toFixed(2))));
      } else if (e.key.toLowerCase() === 'm' && !e.ctrlKey && !e.metaKey) {
        setIsMuted((m) => !m);
      } else if (e.key.toLowerCase() === 'n') {
        handleNext(false);
      } else if (e.key.toLowerCase() === 'p') {
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleExit, togglePlay, currentTime, duration, handleNext, handlePrev]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0b0f16] text-neutral-100 overflow-hidden select-none font-['Plus_Jakarta_Sans','Hind_Siliguri',sans-serif]">
      {/* Hidden native audio element */}
      <audio
        ref={audioRef}
        preload="metadata"
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onDurationChange={(e) => setDuration(e.currentTarget.duration || 0)}
        onEnded={() => handleNext(true)}
        onError={() => {
          if (currentTrack) {
            setAudioError('Unable to play this file. Check format or file location.');
            setIsPlaying(false);
          }
        }}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac,.aac,.webm,.opus"
        multiple
        className="hidden"
        onChange={handleAddLocalFiles}
      />

      {/* Ambient subtle top glow */}
      <div
        className="pointer-events-none absolute -top-40 left-1/4 w-[520px] h-[520px] rounded-full opacity-20 blur-3xl transition-all duration-700"
        style={{
          background: isPlaying
            ? 'radial-gradient(circle, rgba(45,212,191,0.55) 0%, rgba(14,165,233,0.18) 55%, transparent 75%)'
            : 'radial-gradient(circle, rgba(71,85,105,0.4) 0%, transparent 70%)',
        }}
      />

      {/* Header */}
      <header className="relative z-10 h-14 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleExit}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-neutral-200 transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
          <div className="flex items-center gap-2">
            <Music className="w-4 h-4 text-teal-400" />
            <h1 className="text-sm font-bold tracking-tight text-white">Media Player</h1>
            <span className="text-[11px] text-neutral-400 tabular-nums">
              {allTracks.length} {allTracks.length === 1 ? 'track' : 'tracks'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isDesktop && (
            <>
              <button
                type="button"
                onClick={handleOpenFolder}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-neutral-200 transition cursor-pointer"
                title="Open installed songs folder"
              >
                <FolderOpen className="w-3.5 h-3.5 text-teal-400" />
                <span className="hidden sm:inline">Open Songs Folder</span>
              </button>
              <button
                type="button"
                onClick={loadBundledSongs}
                className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-neutral-300 transition cursor-pointer"
                title="Refresh songs list"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-neutral-950 text-xs font-semibold transition cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Add Audio</span>
          </button>
        </div>
      </header>

      {/* Main Split Stage */}
      <div className="relative z-10 flex-1 grid grid-cols-1 lg:grid-cols-[1fr_380px] min-h-0 overflow-hidden">
        {/* Left: Now Playing + Equalizer + Transport */}
        <div className="flex flex-col items-center justify-between p-6 md:p-10 min-h-0 overflow-y-auto">
          <div className="w-full max-w-md flex flex-col items-center my-auto gap-6">
            {/* Vinyl Disc / Cover Art */}
            <div className="relative w-52 h-52 sm:w-64 sm:h-64 flex items-center justify-center">
              <div
                className={`absolute inset-0 rounded-full border border-white/10 shadow-2xl overflow-hidden flex items-center justify-center ${
                  isPlaying ? 'animate-[spin_18s_linear_infinite]' : ''
                }`}
                style={{
                  background: currentTrack?.coverUrl
                    ? '#111827'
                    : 'radial-gradient(circle at center, #1e293b 0%, #0f172a 55%, #020617 100%)',
                }}
              >
                {currentTrack?.coverUrl ? (
                  <img
                    src={currentTrack.coverUrl}
                    alt={currentTrack.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <>
                    {/* Vinyl grooves */}
                    <div className="absolute inset-4 rounded-full border border-white/5" />
                    <div className="absolute inset-9 rounded-full border border-white/5" />
                    <div className="absolute inset-14 rounded-full border border-white/5" />
                    <div className="w-24 h-24 rounded-full bg-gradient-to-br from-teal-400/90 to-sky-600/90 flex items-center justify-center shadow-lg">
                      <Disc3 className="w-10 h-10 text-neutral-950/80" />
                    </div>
                  </>
                )}
              </div>
              {/* Center spindle */}
              <div className="relative z-10 w-5 h-5 rounded-full bg-[#0b0f16] border-2 border-white/30" />
            </div>

            {/* Track Info */}
            <div className="text-center max-w-full px-2">
              <h2 className="text-xl sm:text-2xl font-bold text-white truncate">
                {currentTrack ? currentTrack.title : 'No song selected'}
              </h2>
              <p className="text-sm text-neutral-400 mt-1 truncate">
                {currentTrack
                  ? `${currentTrack.artist}${currentTrack.album ? ` · ${currentTrack.album}` : ''}`
                  : isDesktop
                  ? 'Put audio files inside the songs/ folder to bundle them with the .exe'
                  : 'Click Add Audio to play songs right away'}
              </p>
              {audioError && (
                <p className="text-xs text-rose-400 mt-2">{audioError}</p>
              )}
            </div>

            {/* Live Equalizer */}
            <canvas
              ref={canvasRef}
              width={440}
              height={54}
              className="w-full max-w-sm h-12 opacity-90"
            />

            {/* Seek Bar */}
            <div className="w-full space-y-1.5">
              <input
                type="range"
                min={0}
                max={duration > 0 ? duration : 1}
                step={0.1}
                value={Math.min(currentTime, duration > 0 ? duration : 1)}
                onChange={(e) => handleSeek(parseFloat(e.target.value))}
                disabled={!currentTrack || duration <= 0}
                className="w-full h-1.5 accent-teal-400 bg-white/15 rounded-full cursor-pointer disabled:opacity-40"
              />
              <div className="flex items-center justify-between text-[11px] text-neutral-400 tabular-nums">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            {/* Primary Transport Controls */}
            <div className="flex items-center justify-center gap-4 sm:gap-5">
              <button
                type="button"
                onClick={() => setIsShuffle((s) => !s)}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition cursor-pointer ${
                  isShuffle
                    ? 'bg-teal-500/20 text-teal-300'
                    : 'text-neutral-400 hover:text-white hover:bg-white/10'
                }`}
                title="Shuffle"
              >
                <Shuffle className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handlePrev}
                disabled={allTracks.length === 0}
                className="w-10 h-10 rounded-full flex items-center justify-center text-neutral-200 hover:text-white hover:bg-white/10 transition cursor-pointer disabled:opacity-35"
                title="Previous (P)"
              >
                <SkipBack className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={togglePlay}
                disabled={!currentTrack}
                className="w-14 h-14 rounded-full bg-teal-400 hover:bg-teal-300 text-neutral-950 flex items-center justify-center shadow-lg shadow-teal-500/25 transition cursor-pointer disabled:opacity-40"
                title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
              >
                {isPlaying ? (
                  <Pause className="w-6 h-6 fill-current" />
                ) : (
                  <Play className="w-6 h-6 fill-current ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => handleNext(false)}
                disabled={allTracks.length === 0}
                className="w-10 h-10 rounded-full flex items-center justify-center text-neutral-200 hover:text-white hover:bg-white/10 transition cursor-pointer disabled:opacity-35"
                title="Next (N)"
              >
                <SkipForward className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={handleCycleRepeat}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition cursor-pointer ${
                  repeatMode !== 'off'
                    ? 'bg-teal-500/20 text-teal-300'
                    : 'text-neutral-400 hover:text-white hover:bg-white/10'
                }`}
                title={`Repeat: ${repeatMode}`}
              >
                {repeatMode === 'one' ? (
                  <Repeat1 className="w-4 h-4" />
                ) : (
                  <Repeat className="w-4 h-4" />
                )}
              </button>
            </div>

            {/* Volume & Speed Row */}
            <div className="w-full flex items-center justify-between gap-4 pt-1">
              <div className="flex items-center gap-2 flex-1 max-w-[200px]">
                <button
                  type="button"
                  onClick={() => setIsMuted((m) => !m)}
                  className="text-neutral-300 hover:text-white transition cursor-pointer"
                  title="Mute (M)"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="w-4 h-4 text-neutral-500" />
                  ) : volume < 0.5 ? (
                    <Volume1 className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={isMuted ? 0 : volume}
                  onChange={(e) => {
                    const next = parseFloat(e.target.value);
                    setVolume(next);
                    if (next > 0 && isMuted) setIsMuted(false);
                  }}
                  className="w-full h-1 accent-teal-400 bg-white/15 rounded-full cursor-pointer"
                />
              </div>

              <button
                type="button"
                onClick={handleCycleSpeed}
                className="px-2.5 py-1 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-neutral-200 tabular-nums transition cursor-pointer"
                title="Playback speed"
              >
                {playbackRate}×
              </button>
            </div>
          </div>

          <p className="text-[11px] text-neutral-500 mt-6 text-center">
            Space Play/Pause · ←/→ Seek · N/P Skip · M Mute · Esc Exit
          </p>
        </div>

        {/* Right: Playlist Sidebar */}
        <aside className="flex flex-col border-t lg:border-t-0 lg:border-l border-white/10 bg-black/25 min-h-0 overflow-hidden">
          <div className="p-3.5 border-b border-white/10 shrink-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search songs..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-teal-400/60"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {filteredTracks.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-6 py-12 gap-3 text-neutral-400">
                <Music className="w-8 h-8 text-neutral-600" />
                <p className="text-xs font-medium text-neutral-300">
                  {allTracks.length === 0 ? 'No songs loaded yet' : 'No matching songs'}
                </p>
                <p className="text-[11px] text-neutral-500 leading-relaxed max-w-[260px]">
                  {isDesktop
                    ? 'Place .mp3, .m4a, .wav, or .flac files inside the songs/ folder before building the .exe, or click Open Songs Folder to add them now.'
                    : 'Drop .mp3 files into songs/ before building the Windows .exe, or click Add Audio above to test playback here.'}
                </p>
              </div>
            ) : (
              filteredTracks.map((track) => {
                const active = track.id === currentTrackId;
                return (
                  <div
                    key={track.id}
                    onClick={() => playTrack(track)}
                    className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl transition cursor-pointer ${
                      active
                        ? 'bg-teal-500/15 border border-teal-400/30'
                        : 'hover:bg-white/5 border border-transparent'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-lg overflow-hidden bg-white/5 flex items-center justify-center shrink-0">
                      {track.coverUrl ? (
                        <img
                          src={track.coverUrl}
                          alt={track.title}
                          className="w-full h-full object-cover"
                        />
                      ) : active && isPlaying ? (
                        <div className="flex items-end gap-0.5 h-3.5">
                          <span className="w-0.5 h-3 bg-teal-400 rounded-full animate-pulse" />
                          <span className="w-0.5 h-2 bg-teal-400 rounded-full animate-pulse [animation-delay:150ms]" />
                          <span className="w-0.5 h-3.5 bg-teal-400 rounded-full animate-pulse [animation-delay:300ms]" />
                        </div>
                      ) : (
                        <Music
                          className={`w-4 h-4 ${active ? 'text-teal-400' : 'text-neutral-500'}`}
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs font-semibold truncate ${
                          active ? 'text-teal-300' : 'text-neutral-100'
                        }`}
                      >
                        {track.title}
                      </p>
                      <p className="text-[11px] text-neutral-400 truncate mt-0.5">
                        {track.artist}
                        {track.fileSize ? ` · ${formatSize(track.fileSize)}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-[10px] font-medium ${
                          track.isBundled ? 'text-teal-400/80' : 'text-neutral-500'
                        }`}
                      >
                        {track.isBundled ? 'Built-in' : 'Local'}
                      </span>
                      {!track.isBundled && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveLocalTrack(track.id);
                          }}
                          className="p-1 rounded-md text-neutral-500 hover:text-rose-400 hover:bg-white/10 opacity-0 group-hover:opacity-100 transition cursor-pointer"
                          title="Remove from list"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
