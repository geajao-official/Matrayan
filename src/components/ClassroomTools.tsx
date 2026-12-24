import React, { useState, useEffect, useRef } from 'react';
import {
  Timer,
  Users,
  Sun,
  Eye,
  Ruler,
  Compass,
  Triangle,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  X,
  Send,
} from 'lucide-react';
import { FORMULA_BANK } from '../data/sampleFormulas';
import { soundEffects } from '../services/audio';
import { RollRange } from '../services/storage';
import { SlidingTabs } from './ui/SlidingTabs';
import { EclipseToggle } from './ui/EclipseToggle';
import { CurtainToggle, BrassToggle, InkToggle } from './ui/SignatureToggles';
import confetti from 'canvas-confetti';

interface ClassroomToolsProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertFormula: (formula: string, title: string) => void;
  spotlightActive: boolean;
  onToggleSpotlight: () => void;
  curtainActive: boolean;
  onToggleCurtain: () => void;
  rulerActive: boolean;
  onToggleRuler: () => void;
  compassActive: boolean;
  onToggleCompass: () => void;
  protractorActive: boolean;
  onToggleProtractor: () => void;
  rollRange: RollRange;
}

const TOOL_TABS = [
  { id: 'timer' as const, label: 'Timer' },
  { id: 'picker' as const, label: 'Picker' },
  { id: 'tools' as const, label: 'Screen' },
  { id: 'formulas' as const, label: 'Formulas' },
];

const TIMER_MODES = [
  { id: 'timer' as const, label: 'Countdown' },
  { id: 'stopwatch' as const, label: 'Stopwatch' },
];

export const ClassroomTools: React.FC<ClassroomToolsProps> = ({
  isOpen,
  onClose,
  onInsertFormula,
  spotlightActive,
  onToggleSpotlight,
  curtainActive,
  onToggleCurtain,
  rulerActive,
  onToggleRuler,
  compassActive,
  onToggleCompass,
  protractorActive,
  onToggleProtractor,
  rollRange,
}) => {
  const [activeTab, setActiveTab] = useState<'timer' | 'picker' | 'tools' | 'formulas'>('timer');

  // Timer State
  const [timerSeconds, setTimerSeconds] = useState(300);
  const [initialDuration, setInitialDuration] = useState(300);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [timerMode, setTimerMode] = useState<'timer' | 'stopwatch'>('timer');
  const [stopwatchSeconds, setStopwatchSeconds] = useState(0);
  const [customMins, setCustomMins] = useState('5');
  const [customSecs, setCustomSecs] = useState('0');

  // Student Picker State (roll number range from Settings)
  const [pickedRoll, setPickedRoll] = useState<number | null>(null);
  const [pickedHistory, setPickedHistory] = useState<number[]>([]);
  const [avoidRepeats, setAvoidRepeats] = useState<boolean>(true);
  const [isRolling, setIsRolling] = useState(false);
  const pickerIntervalRef = useRef<number | null>(null);

  const totalRolls = Math.max(1, rollRange.end - rollRange.start + 1);

  useEffect(() => {
    setPickedRoll(null);
    setPickedHistory([]);
  }, [rollRange.start, rollRange.end]);

  useEffect(() => {
    return () => {
      if (pickerIntervalRef.current !== null) {
        window.clearInterval(pickerIntervalRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen && pickerIntervalRef.current !== null) {
      window.clearInterval(pickerIntervalRef.current);
      pickerIntervalRef.current = null;
      setIsRolling(false);
    }
  }, [isOpen]);

  useEffect(() => {
    let interval: number | null = null;
    if (isTimerRunning) {
      interval = window.setInterval(() => {
        if (timerMode === 'timer') {
          setTimerSeconds((prev) => {
            if (prev <= 1) {
              setIsTimerRunning(false);
              soundEffects.playSchoolBell();
              confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
              return 0;
            }
            if (prev % 60 === 0 || prev <= 5) {
              soundEffects.playTick();
            }
            return prev - 1;
          });
        } else {
          setStopwatchSeconds((prev) => prev + 1);
        }
      }, 1000);
    }
    return () => {
      if (interval !== null) window.clearInterval(interval);
    };
  }, [isTimerRunning, timerMode]);

  const handlePickStudent = () => {
    if (isRolling) return;
    setIsRolling(true);
    setPickedRoll(null);

    const usedSet = new Set(pickedHistory);
    let pool: number[] = [];
    if (avoidRepeats) {
      for (let r = rollRange.start; r <= rollRange.end; r++) {
        if (!usedSet.has(r)) pool.push(r);
      }
      if (pool.length === 0) {
        // All rolls have been called; reset pool automatically
        setPickedHistory([]);
        for (let r = rollRange.start; r <= rollRange.end; r++) {
          pool.push(r);
        }
      }
    }

    let count = 0;
    const maxCount = 18;
    pickerIntervalRef.current = window.setInterval(() => {
      const randRoll =
        rollRange.start + Math.floor(Math.random() * totalRolls);
      setPickedRoll(randRoll);
      soundEffects.playTick();
      count++;

      if (count >= maxCount) {
        if (pickerIntervalRef.current !== null) {
          window.clearInterval(pickerIntervalRef.current);
          pickerIntervalRef.current = null;
        }
        setIsRolling(false);
        const finalRoll =
          avoidRepeats && pool.length > 0
            ? pool[Math.floor(Math.random() * pool.length)]
            : rollRange.start + Math.floor(Math.random() * totalRolls);
        setPickedRoll(finalRoll);
        if (avoidRepeats) {
          setPickedHistory((prev) =>
            prev.length >= totalRolls ? [finalRoll] : [...prev, finalRoll]
          );
        }
        soundEffects.playWinnerChime();
        confetti({
          particleCount: 100,
          spread: 80,
          origin: { y: 0.5 },
        });
      }
    }, 85);
  };

  const setTimerPreset = (secs: number) => {
    soundEffects.playClick(640);
    setIsTimerRunning(false);
    setTimerMode('timer');
    setInitialDuration(secs);
    setTimerSeconds(secs);
    setCustomMins(String(Math.floor(secs / 60)));
    setCustomSecs(String(secs % 60));
  };

  const handleApplyCustomTimer = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(0, Math.min(180, parseInt(customMins || '0', 10) || 0));
    const secs = Math.max(0, Math.min(59, parseInt(customSecs || '0', 10) || 0));
    const total = Math.max(1, mins * 60 + secs);
    setTimerPreset(total);
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed top-14 right-4 z-40 w-80 sm:w-96 bg-white border border-neutral-200 rounded-xl shadow-lg overflow-hidden flex flex-col text-neutral-900 max-h-[85vh]">
      {/* Header */}
      <div className="px-3.5 py-2.5 bg-white border-b border-neutral-200 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Timer className="w-4 h-4 text-neutral-700" />
          <span className="text-xs font-semibold text-neutral-900">Classroom Tools</span>
        </div>
        <button
          type="button"
          onClick={() => {
            soundEffects.playMenuOpen(false);
            onClose();
          }}
          className="p-1 rounded hover:bg-neutral-100 text-neutral-500 hover:text-neutral-900 transition cursor-pointer"
          title="Close Tools"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Tabs — 04. Tab Pill Glide */}
      <div className="p-1.5 bg-neutral-50 border-b border-neutral-200">
        <SlidingTabs
          items={TOOL_TABS}
          value={activeTab}
          onChange={setActiveTab}
          fullWidth
        />
      </div>

      {/* Tab 1: Timer & Stopwatch */}
      {activeTab === 'timer' && (
        <div className="p-4 space-y-4 overflow-y-auto">
          <SlidingTabs
            items={TIMER_MODES}
            value={timerMode}
            onChange={(next) => {
              setIsTimerRunning(false);
              setTimerMode(next);
            }}
            fullWidth
            className="bg-neutral-100 border border-neutral-200 p-0.5 rounded-md"
            pillClassName="bg-white shadow-xs rounded"
            activeTextClassName="text-neutral-900"
            inactiveTextClassName="text-neutral-500 hover:text-neutral-900"
          />

          <div className="text-center bg-neutral-50 border border-neutral-200 rounded-md p-6">
            <span className="font-mono text-5xl font-semibold text-neutral-900 tracking-tight tabular-nums">
              {timerMode === 'timer' ? formatTime(timerSeconds) : formatTime(stopwatchSeconds)}
            </span>
            <p className="text-[11px] text-neutral-500 mt-2">
              {timerMode === 'timer'
                ? timerSeconds === 0
                  ? 'Time is up'
                  : 'Activity countdown'
                : 'Elapsed time'}
            </p>
          </div>

          {timerMode === 'timer' && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { label: '1m', s: 60 },
                  { label: '2m', s: 120 },
                  { label: '5m', s: 300 },
                  { label: '10m', s: 600 },
                  { label: '15m', s: 900 },
                  { label: '20m', s: 1200 },
                  { label: '30m', s: 1800 },
                  { label: '45m', s: 2700 },
                ].map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setTimerPreset(p.s)}
                    className={`py-1.5 rounded-md text-xs font-medium border transition tabular-nums cursor-pointer ${
                      timerSeconds === p.s && !isTimerRunning
                        ? 'bg-neutral-900 text-white border-neutral-900'
                        : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-100'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <form onSubmit={handleApplyCustomTimer} className="flex items-center gap-1.5 pt-1">
                <label className="flex-1 flex items-center gap-1 text-[11px] text-neutral-600">
                  <input
                    type="number"
                    min={0}
                    max={180}
                    value={customMins}
                    onChange={(e) => setCustomMins(e.target.value)}
                    aria-label="Custom minutes"
                    className="w-full bg-white border border-neutral-200 rounded-md px-2 py-1.5 text-xs font-mono text-neutral-900 text-center tabular-nums focus:outline-none focus:border-neutral-900"
                  />
                  <span>m</span>
                </label>
                <label className="flex-1 flex items-center gap-1 text-[11px] text-neutral-600">
                  <input
                    type="number"
                    min={0}
                    max={59}
                    value={customSecs}
                    onChange={(e) => setCustomSecs(e.target.value)}
                    aria-label="Custom seconds"
                    className="w-full bg-white border border-neutral-200 rounded-md px-2 py-1.5 text-xs font-mono text-neutral-900 text-center tabular-nums focus:outline-none focus:border-neutral-900"
                  />
                  <span>s</span>
                </label>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-md bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium transition cursor-pointer"
                >
                  Set
                </button>
              </form>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                soundEffects.playClick(isTimerRunning ? 480 : 700);
                setIsTimerRunning(!isTimerRunning);
              }}
              className="flex-1 py-2 rounded-md bg-neutral-900 hover:bg-neutral-800 text-white font-medium text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              {isTimerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isTimerRunning ? 'Pause' : 'Start'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEffects.playClick(520);
                setIsTimerRunning(false);
                if (timerMode === 'timer') setTimerSeconds(initialDuration);
                else setStopwatchSeconds(0);
              }}
              className="p-2 rounded-md border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700 transition cursor-pointer"
              title="Reset"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => soundEffects.playSchoolBell()}
              className="p-2 rounded-md border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700 transition cursor-pointer"
              title="Play Bell"
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Tab 2: Student Picker (Roll Number Range) */}
      {activeTab === 'picker' && (
        <div className="p-4 space-y-4 overflow-y-auto">
          <div className="text-center bg-neutral-50 border border-neutral-200 rounded-md p-6 min-h-[150px] flex flex-col items-center justify-center">
            {pickedRoll !== null ? (
              <div className="space-y-1">
                <span className="text-[11px] font-medium text-neutral-500">
                  Selected Roll
                </span>
                <h3 className="text-5xl font-mono font-bold text-neutral-900 tabular-nums tracking-tight">
                  {pickedRoll}
                </h3>
              </div>
            ) : (
              <div className="text-neutral-500 text-xs flex flex-col items-center gap-2">
                <Users className="w-6 h-6 text-neutral-400" />
                <span>Pick a random roll number from the range.</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePickStudent}
              disabled={isRolling}
              className="flex-1 py-2.5 rounded-md bg-neutral-900 hover:bg-neutral-800 text-white font-medium text-xs transition disabled:opacity-50 cursor-pointer"
            >
              {isRolling ? 'Picking…' : 'Pick Random Roll'}
            </button>
            {pickedHistory.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  soundEffects.playClick(520);
                  setPickedHistory([]);
                  setPickedRoll(null);
                }}
                className="p-2.5 rounded-md border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700 transition cursor-pointer"
                title="Reset picked history"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-neutral-100">
            <div>
              <p className="text-xs font-medium text-neutral-800">Avoid repeats</p>
              <p className="text-[11px] text-neutral-500 tabular-nums">
                Range {rollRange.start}–{rollRange.end} · {pickedHistory.length}/{totalRolls} called
              </p>
            </div>
            <InkToggle
              checked={avoidRepeats}
              onChange={(val) => setAvoidRepeats(val)}
              label="Avoid repeat rolls"
            />
          </div>
        </div>
      )}

      {/* Tab 3: Screen Tools — 01. Toggle Squash */}
      {activeTab === 'tools' && (
        <div className="p-4 space-y-2.5 overflow-y-auto">
          <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-md flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sun className="w-4 h-4 text-neutral-600 shrink-0" />
              <div>
                <p className="text-xs font-medium text-neutral-900">Spotlight</p>
                <p className="text-[11px] text-neutral-500">Focus on one area</p>
              </div>
            </div>
            <EclipseToggle
              checked={spotlightActive}
              onChange={() => onToggleSpotlight()}
              label="Toggle Spotlight"
            />
          </div>

          <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-md flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Eye className="w-4 h-4 text-neutral-600 shrink-0" />
              <div>
                <p className="text-xs font-medium text-neutral-900">Curtain</p>
                <p className="text-[11px] text-neutral-500">Pull-down reveal shade</p>
              </div>
            </div>
            <CurtainToggle
              checked={curtainActive}
              onChange={() => onToggleCurtain()}
              label="Toggle Curtain"
            />
          </div>

          <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-md flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Ruler className="w-4 h-4 text-neutral-600 shrink-0" />
              <div>
                <p className="text-xs font-medium text-neutral-900">Ruler</p>
                <p className="text-[11px] text-neutral-500">Draggable 30 cm ruler</p>
              </div>
            </div>
            <BrassToggle
              checked={rulerActive}
              onChange={() => onToggleRuler()}
              label="Toggle Ruler"
            />
          </div>

          <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-md flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Compass className="w-4 h-4 text-neutral-600 shrink-0" />
              <div>
                <p className="text-xs font-medium text-neutral-900">Compass</p>
                <p className="text-[11px] text-neutral-500">Draw calibrated circles & arcs</p>
              </div>
            </div>
            <BrassToggle
              checked={compassActive}
              onChange={() => onToggleCompass()}
              label="Toggle Compass"
            />
          </div>

          <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-md flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Triangle className="w-4 h-4 text-neutral-600 shrink-0" />
              <div>
                <p className="text-xs font-medium text-neutral-900">Angle / Protractor</p>
                <p className="text-[11px] text-neutral-500">Measure & draw 0°–180° angles</p>
              </div>
            </div>
            <BrassToggle
              checked={protractorActive}
              onChange={() => onToggleProtractor()}
              label="Toggle Protractor"
            />
          </div>
        </div>
      )}

      {/* Tab 4: Formula Bank */}
      {activeTab === 'formulas' && (
        <div className="p-4 space-y-2 overflow-y-auto max-h-[380px]">
          <span className="text-[11px] text-neutral-500 block mb-1">
            Click a formula to insert it on the active board page
          </span>

          {FORMULA_BANK.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                soundEffects.playWinnerChime();
                onInsertFormula(f.latexText, f.title);
              }}
              className="w-full text-left p-2.5 bg-neutral-50 border border-neutral-200 hover:border-neutral-400 rounded-md cursor-pointer transition flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <span className="text-[10px] font-medium text-neutral-500">{f.category}</span>
                <p className="font-mono text-xs text-neutral-900 truncate">{f.latexText}</p>
                <p className="text-[11px] text-neutral-500 mt-0.5 truncate">{f.description}</p>
              </div>
              <Send className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
