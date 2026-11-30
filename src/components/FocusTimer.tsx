import React, { useState, useEffect, useRef } from 'react';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  Clock, 
  Volume2, 
  VolumeX, 
  Sparkles, 
  CheckCircle2, 
  Flame, 
  Award,
  CloudRain,
  Radio,
  Wind,
  Zap
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ActiveTab } from '../types';
import { db, collection, addDoc, serverTimestamp } from '../lib/firebase';

interface FocusTimerProps {
  setActiveTab: (tab: ActiveTab) => void;
}

export const FocusTimer: React.FC<FocusTimerProps> = ({ setActiveTab }) => {
  const { user, recordStudyTime, addXp } = useAuth();
  
  // Timer Mode State
  const [timerMode, setTimerMode] = useState<'pomodoro' | 'shortBreak' | 'longBreak' | 'stopwatch'>('pomodoro');
  const [selectedSubject, setSelectedSubject] = useState<string>('General Study');
  
  // Durations in Seconds
  const modeDurations = {
    pomodoro: 25 * 60,
    shortBreak: 5 * 60,
    longBreak: 15 * 60,
    stopwatch: 0
  };

  const [timeLeft, setTimeLeft] = useState<number>(25 * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [sessionCompleted, setSessionCompleted] = useState<boolean>(false);

  // Ambient Audio Generator State
  const [activeSound, setActiveSound] = useState<'off' | 'rain' | 'beta' | 'white'>('off');
  const audioCtxRef = useRef<AudioContext | null>(null);
  const soundNodeRef = useRef<AudioNode | null>(null);

  // Stopwatch Countup Ref
  const timerIntervalRef = useRef<any>(null);

  useEffect(() => {
    if (timerMode !== 'stopwatch') {
      setTimeLeft(modeDurations[timerMode]);
    } else {
      setTimeLeft(0);
    }
    setIsRunning(false);
  }, [timerMode]);

  // Main Timer Loop
  useEffect(() => {
    if (isRunning) {
      timerIntervalRef.current = setInterval(() => {
        if (timerMode === 'stopwatch') {
          setTimeLeft((prev) => prev + 1);
        } else {
          setTimeLeft((prev) => {
            if (prev <= 1) {
              clearInterval(timerIntervalRef.current);
              handleTimerComplete();
              return 0;
            }
            return prev - 1;
          });
        }
      }, 1000);
    } else {
      clearInterval(timerIntervalRef.current);
    }

    return () => clearInterval(timerIntervalRef.current);
  }, [isRunning, timerMode]);

  const handleTimerComplete = async () => {
    setIsRunning(false);
    stopAmbientSound();
    setSessionCompleted(true);

    const minutesFocused = Math.max(Math.round(modeDurations[timerMode] / 60), 1);
    await recordStudyTime(minutesFocused);

    if (user && !user.isGuest) {
      try {
        const sessRef = collection(db, 'users', user.uid, 'sessions');
        await addDoc(sessRef, {
          userId: user.uid,
          subject: selectedSubject,
          durationMinutes: minutesFocused,
          type: timerMode,
          completedAt: serverTimestamp()
        });
      } catch (e) {
        console.error('Error recording session to Firestore:', e);
      }
    }
  };

  const handleManualSaveStopwatch = async () => {
    if (timeLeft < 60) return;
    setIsRunning(false);
    stopAmbientSound();
    
    const minutesFocused = Math.floor(timeLeft / 60);
    await recordStudyTime(minutesFocused);
    setSessionCompleted(true);
  };

  // Web Audio API Ambient Sound Synthesizer
  const toggleAmbientSound = (type: 'off' | 'rain' | 'beta' | 'white') => {
    stopAmbientSound();
    if (type === 'off') {
      setActiveSound('off');
      return;
    }

    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }

      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);

      if (type === 'white' || type === 'rain') {
        for (let i = 0; i < bufferSize; i++) {
          output[i] = Math.random() * 2 - 1;
        }
      } else if (type === 'beta') {
        // Binaural 14Hz Beta Focus Waves
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();

        osc1.frequency.value = 200; // Base carrier
        osc2.frequency.value = 214; // +14Hz Beta difference

        gain.gain.value = 0.08;
        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);

        osc1.start();
        osc2.start();

        soundNodeRef.current = gain;
        setActiveSound('beta');
        return;
      }

      const whiteNoise = ctx.createBufferSource();
      whiteNoise.buffer = noiseBuffer;
      whiteNoise.loop = true;

      const filter = ctx.createBiquadFilter();
      if (type === 'rain') {
        filter.type = 'lowpass';
        filter.frequency.value = 800; // Soft rain rumble
      } else {
        filter.type = 'bandpass';
        filter.frequency.value = 1000;
      }

      const gain = ctx.createGain();
      gain.gain.value = 0.05;

      whiteNoise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      whiteNoise.start();
      soundNodeRef.current = gain;
      setActiveSound(type);
    } catch (e) {
      console.error('Web Audio error:', e);
    }
  };

  const stopAmbientSound = () => {
    if (soundNodeRef.current) {
      try {
        (soundNodeRef.current as any).disconnect();
      } catch (e) {}
      soundNodeRef.current = null;
    }
    setActiveSound('off');
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const totalSecs = timerMode === 'stopwatch' ? 3600 : modeDurations[timerMode];
  const progressPercent = timerMode === 'stopwatch' ? 100 : Math.round(((totalSecs - timeLeft) / totalSecs) * 100);

  const subjects = ['General Study', 'Chemistry', 'Physics', 'Mathematics', 'Biology', 'Computer Science', 'Literature', 'History'];

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12 animate-fade-in">
      
      {/* Top Banner */}
      <div className="p-6 rounded-3xl glass-panel border border-white/40 dark:border-white/10 shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Clock className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            Liquid Focus Engine & Ambient Soundscape
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Maintain deep cognitive focus using Pomodoro intervals paired with synthesized focus soundscapes.
          </p>
        </div>

        {/* Subject Context Selector */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-500">Subject:</span>
          <select
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="px-3 py-1.5 rounded-xl glass-input text-xs font-semibold"
          >
            {subjects.map((s) => (
              <option key={s} value={s} className="dark:bg-slate-900">
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Focus Dial Section */}
      <div className="p-8 md:p-12 rounded-3xl glass-panel border border-white/40 dark:border-white/10 shadow-xl text-center space-y-8 relative overflow-hidden">
        
        {/* Mode Selector Pills */}
        <div className="inline-flex items-center p-1.5 rounded-2xl bg-slate-200/60 dark:bg-slate-800/60 border border-white/20 dark:border-white/10 shadow-inner">
          <button
            onClick={() => setTimerMode('pomodoro')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              timerMode === 'pomodoro'
                ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-md'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Pomodoro (25m)
          </button>
          <button
            onClick={() => setTimerMode('shortBreak')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              timerMode === 'shortBreak'
                ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-md'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Short Break (5m)
          </button>
          <button
            onClick={() => setTimerMode('longBreak')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              timerMode === 'longBreak'
                ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-md'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Long Break (15m)
          </button>
          <button
            onClick={() => setTimerMode('stopwatch')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              timerMode === 'stopwatch'
                ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-md'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Stopwatch
          </button>
        </div>

        {/* Circular Dial Display */}
        <div className="relative w-64 h-64 mx-auto flex items-center justify-center">
          <svg className="w-full h-full transform -rotate-90">
            <circle
              cx="128"
              cy="128"
              r="110"
              stroke="currentColor"
              strokeWidth="12"
              className="text-slate-200/50 dark:text-slate-800/50 fill-none"
            />
            <circle
              cx="128"
              cy="128"
              r="110"
              stroke="currentColor"
              strokeWidth="12"
              strokeDasharray={2 * Math.PI * 110}
              strokeDashoffset={2 * Math.PI * 110 * (1 - progressPercent / 100)}
              strokeLinecap="round"
              className="text-emerald-500 fill-none transition-all duration-1000"
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-5xl font-black tracking-tight text-slate-900 dark:text-white font-mono">
              {formatTime(timeLeft)}
            </span>
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-2 uppercase tracking-widest">
              {timerMode} mode
            </span>
          </div>
        </div>

        {/* Primary Controls */}
        <div className="flex items-center justify-center gap-4">
          <button
            onClick={() => setIsRunning(!isRunning)}
            className="w-16 h-16 rounded-3xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-xl shadow-emerald-500/30 hover:scale-105 transition-all"
          >
            {isRunning ? <Pause className="w-8 h-8 fill-white" /> : <Play className="w-8 h-8 fill-white ml-1" />}
          </button>

          <button
            onClick={() => {
              setIsRunning(false);
              setTimeLeft(timerMode === 'stopwatch' ? 0 : modeDurations[timerMode]);
            }}
            className="p-4 rounded-2xl glass-pill text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
            title="Reset Timer"
          >
            <RotateCcw className="w-5 h-5" />
          </button>

          {timerMode === 'stopwatch' && timeLeft > 60 && (
            <button
              onClick={handleManualSaveStopwatch}
              className="px-4 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md"
            >
              Log Session ({Math.floor(timeLeft / 60)}m)
            </button>
          )}
        </div>

        {/* Ambient Sound Generators */}
        <div className="pt-6 border-t border-slate-200/50 dark:border-slate-800/50">
          <p className="text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-3 flex items-center justify-center gap-1.5">
            <Radio className="w-4 h-4 text-emerald-500" /> Web Audio Ambient Soundscapes
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              onClick={() => toggleAmbientSound('off')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                activeSound === 'off'
                  ? 'bg-slate-300 dark:bg-slate-700 text-slate-900 dark:text-white'
                  : 'glass-pill text-slate-500'
              }`}
            >
              Mute
            </button>
            <button
              onClick={() => toggleAmbientSound('rain')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                activeSound === 'rain'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'glass-pill text-slate-700 dark:text-slate-300'
              }`}
            >
              <CloudRain className="w-3.5 h-3.5" /> Soft Rain
            </button>
            <button
              onClick={() => toggleAmbientSound('beta')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                activeSound === 'beta'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'glass-pill text-slate-700 dark:text-slate-300'
              }`}
            >
              <Zap className="w-3.5 h-3.5" /> 14Hz Beta Waves
            </button>
            <button
              onClick={() => toggleAmbientSound('white')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                activeSound === 'white'
                  ? 'bg-purple-600 text-white shadow-md'
                  : 'glass-pill text-slate-700 dark:text-slate-300'
              }`}
            >
              <Wind className="w-3.5 h-3.5" /> Focus Noise
            </button>
          </div>
        </div>

      </div>

      {/* Completion Notification */}
      {sessionCompleted && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-center space-y-2 animate-fade-in">
          <div className="flex items-center justify-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold text-sm">
            <CheckCircle2 className="w-5 h-5" /> Focus Session Logged Successfully!
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Great work! Daily target updated and streak maintained.
          </p>
          <button
            onClick={() => setSessionCompleted(false)}
            className="text-xs font-bold text-emerald-600 dark:text-emerald-400 underline"
          >
            Dismiss
          </button>
        </div>
      )}

    </div>
  );
};
