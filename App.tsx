import React, { useState, useEffect, useRef } from 'react';
import { AlarmClock, Bell, Camera, Moon, RotateCcw, CheckCircle2, AlertTriangle, Volume2, Music } from 'lucide-react';
import { AppState, SNOOZE_DURATION_MS, AlarmSound } from './types';
import { alarmAudio } from './services/audioService';
import { verifyClockImage } from './services/geminiService';
import CameraScanner from './components/CameraScanner';

const App: React.FC = () => {
  const [state, setState] = useState<AppState>(AppState.IDLE);
  const [alarmTime, setAlarmTime] = useState<string>("07:00");
  const [snoozeUntil, setSnoozeUntil] = useState<number | null>(null);
  const [message, setMessage] = useState<string>("");
  const [currentTime, setCurrentTime] = useState(new Date());
  const [selectedSound, setSelectedSound] = useState<AlarmSound>(AlarmSound.SIREN);
  
  // Refs for intervals
  const alarmCheckInterval = useRef<number | null>(null);
  const snoozeInterval = useRef<number | null>(null);
  const cameraTimeoutRef = useRef<number | null>(null);

  // Update current time for the clock display
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Audio Control Logic
  useEffect(() => {
    // Alarm rings only in RINGING state
    if (state === AppState.RINGING) {
      alarmAudio.startAlarm();
    } else {
      alarmAudio.stopAlarm();
    }
  }, [state]);

  // Camera Timeout Logic - Prevent staying in camera mode forever to avoid alarm
  useEffect(() => {
    if (state === AppState.CAMERA) {
      // If user spends > 30 seconds in camera without taking photo, force back to ringing
      cameraTimeoutRef.current = window.setTimeout(() => {
        setState(AppState.RINGING);
        setMessage("Time's up! Taking too long.");
      }, 30000);
    } else {
      if (cameraTimeoutRef.current) {
        clearTimeout(cameraTimeoutRef.current);
        cameraTimeoutRef.current = null;
      }
    }
    return () => {
      if (cameraTimeoutRef.current) clearTimeout(cameraTimeoutRef.current);
    };
  }, [state]);

  // Alarm Trigger Logic
  useEffect(() => {
    if (state === AppState.ARMED) {
      alarmCheckInterval.current = window.setInterval(() => {
        const now = new Date();
        const [hours, minutes] = alarmTime.split(':').map(Number);
        
        if (now.getHours() === hours && now.getMinutes() === minutes && now.getSeconds() === 0) {
          setState(AppState.RINGING);
        }
      }, 500); // Check more frequently to catch the 00 second mark
    } else {
      if (alarmCheckInterval.current) clearInterval(alarmCheckInterval.current);
    }
    return () => {
      if (alarmCheckInterval.current) clearInterval(alarmCheckInterval.current);
    };
  }, [state, alarmTime]);

  // Snooze Timer Logic
  useEffect(() => {
    // Snooze continues counting down even if we are in CAMERA mode (if we entered from snooze)
    if (state === AppState.SNOOZED && snoozeUntil) {
      snoozeInterval.current = window.setInterval(() => {
        if (Date.now() >= snoozeUntil) {
          setState(AppState.RINGING);
          setSnoozeUntil(null);
        }
      }, 100);
    } else {
      if (snoozeInterval.current) clearInterval(snoozeInterval.current);
    }
    return () => {
      if (snoozeInterval.current) clearInterval(snoozeInterval.current);
    };
  }, [state, snoozeUntil]);

  const handleSetAlarm = async () => {
    await alarmAudio.prime();
    setState(AppState.ARMED);
    setMessage("");
  };

  const handleTestSound = async () => {
    await alarmAudio.testSound();
  };

  const handleSoundSelect = (sound: AlarmSound) => {
    setSelectedSound(sound);
    alarmAudio.setSound(sound);
    alarmAudio.testSound(); // Auto-preview
  };

  const handleSnooze = () => {
    setSnoozeUntil(Date.now() + SNOOZE_DURATION_MS);
    setState(AppState.SNOOZED);
  };

  const handleStartVerify = () => {
    setState(AppState.CAMERA);
  };

  const handleImageCaptured = async (imageSrc: string) => {
    setState(AppState.VERIFYING);
    const result = await verifyClockImage(imageSrc);
    
    if (result.verified) {
      setState(AppState.SUCCESS);
    } else {
      setMessage(`Failed: ${result.message}`);
      // Go back to ringing immediately to punish them for trying to trick it
      // Small delay to read the error
      setTimeout(() => {
        setState(AppState.RINGING);
      }, 2500);
    }
  };

  const handleCancelCamera = () => {
    // Always go back to ringing if cancelled, to be relentless
    setState(AppState.RINGING);
  };

  const handleReset = () => {
    setState(AppState.IDLE);
    setMessage("");
    setSnoozeUntil(null);
    alarmAudio.stopAlarm();
  };

  // ---- UI Components ----

  const renderIdle = () => (
    <div className="flex flex-col items-center justify-center h-full space-y-6 p-6 animate-in fade-in duration-500">
      <div className="relative">
        <div className="absolute -inset-4 bg-indigo-500/20 blur-xl rounded-full"></div>
        <AlarmClock className="w-20 h-20 text-indigo-400 relative z-10" />
      </div>
      <h1 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-indigo-300 to-purple-300">
        ClockWatcher
      </h1>
      
      <div className="flex flex-col items-center space-y-2 bg-slate-900/50 p-6 rounded-3xl border border-slate-800 shadow-xl w-full relative">
        <label className="text-slate-400 text-xs uppercase tracking-wider font-semibold">Wake Up At</label>
        <input
          type="time"
          value={alarmTime}
          onChange={(e) => setAlarmTime(e.target.value)}
          className="bg-transparent text-5xl font-bold text-white focus:outline-none text-center w-full [color-scheme:dark]"
        />
      </div>

      {/* Sound Selector */}
      <div className="flex flex-col items-center space-y-2 bg-slate-900/50 p-4 rounded-2xl border border-slate-800 shadow-lg w-full">
        <div className="flex items-center gap-2 text-slate-400 mb-1">
          <Music className="w-3 h-3" />
          <label className="text-xs uppercase tracking-wider font-semibold">Alarm Sound</label>
        </div>
        <div className="flex gap-2 w-full">
          {[AlarmSound.SIREN, AlarmSound.DIGITAL, AlarmSound.NUKE].map(s => (
            <button
              key={s}
              onClick={() => handleSoundSelect(s)}
              className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all border ${
                selectedSound === s 
                ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-900/30' 
                : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700 hover:border-slate-600'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="w-full max-w-xs space-y-3 pt-2">
        <button
          onClick={handleSetAlarm}
          className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-bold text-lg shadow-lg shadow-indigo-900/50 transition-all hover:scale-105 active:scale-95"
        >
          Set Alarm
        </button>
        
        <button
          onClick={handleTestSound}
          className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-medium text-sm transition-all flex items-center justify-center gap-2"
        >
          <Volume2 className="w-4 h-4" />
          Replay Sound
        </button>
      </div>

      <p className="text-slate-500 text-[10px] max-w-xs text-center">
        Warning: The only way to stop this alarm is to scan a real clock.
      </p>
    </div>
  );

  const renderArmed = () => (
    <div className="flex flex-col items-center justify-center h-full space-y-8 p-6 animate-in fade-in">
      <div className="flex items-center space-x-2 text-emerald-400 bg-emerald-400/10 px-4 py-2 rounded-full">
        <CheckCircle2 className="w-4 h-4" />
        <span className="text-sm font-bold uppercase tracking-wide">Alarm Armed</span>
      </div>

      <div className="text-center space-y-2">
        <h2 className="text-slate-400 text-lg">Current Time</h2>
        <div className="text-7xl font-mono font-bold text-slate-200 tracking-tighter">
          {currentTime.toLocaleTimeString([], { hour12: false })}
        </div>
      </div>

      <div className="text-center space-y-1">
        <p className="text-slate-500">Wake up set for</p>
        <p className="text-2xl font-bold text-indigo-400">{alarmTime}</p>
        <div className="mt-2 text-xs text-slate-600 font-mono border border-slate-800 rounded px-2 py-1 inline-block">
          Sound: {selectedSound}
        </div>
      </div>

      <button
        onClick={handleReset}
        className="mt-12 px-6 py-3 border border-slate-700 text-slate-400 rounded-xl hover:bg-slate-800 hover:text-white transition-colors text-sm"
      >
        Cancel Alarm
      </button>
    </div>
  );

  const renderRinging = () => (
    <div className="flex flex-col items-center justify-between h-full p-6 bg-red-950 animate-alarm text-white">
      <div className="mt-8 flex flex-col items-center animate-bounce">
        <Bell className="w-24 h-24 mb-4" />
        <h1 className="text-5xl font-black uppercase tracking-widest">Wake Up!</h1>
        {message && (
            <div className="mt-4 bg-black/30 px-4 py-3 rounded-lg flex items-center gap-2 text-red-200 text-center max-w-xs">
                <AlertTriangle className="w-5 h-5 flex-shrink-0"/>
                <span className="font-bold text-sm leading-tight">{message}</span>
            </div>
        )}
      </div>

      <div className="flex flex-col w-full max-w-sm space-y-4 mb-8">
        <button
          onClick={handleStartVerify}
          className="w-full py-6 bg-white text-red-600 rounded-3xl font-black text-2xl shadow-2xl hover:bg-slate-100 transition-colors flex items-center justify-center gap-3 active:scale-95"
        >
          <Camera className="w-8 h-8" />
          SCAN CLOCK
        </button>
        
        <button
          onClick={handleSnooze}
          className="w-full py-4 bg-red-900/50 border-2 border-red-400 text-red-100 rounded-2xl font-bold text-lg backdrop-blur-sm hover:bg-red-900/70 transition-colors flex items-center justify-center gap-2 active:scale-95"
        >
          <Moon className="w-5 h-5" />
          Snooze (30s)
        </button>
      </div>
    </div>
  );

  const renderSnoozed = () => {
    const remaining = snoozeUntil ? Math.max(0, Math.ceil((snoozeUntil - Date.now()) / 1000)) : 0;
    
    return (
      <div className="flex flex-col items-center justify-center h-full p-6 bg-slate-900 animate-in fade-in">
        <div className="relative mb-8">
            <div className="absolute inset-0 bg-yellow-500/20 blur-3xl rounded-full animate-pulse"></div>
            <Moon className="w-32 h-32 text-yellow-400 relative z-10" />
        </div>
        
        <h2 className="text-2xl font-bold text-yellow-100 mb-2">Snoozed</h2>
        <p className="text-slate-400 mb-8 text-center max-w-xs">Use this time to find a clock.</p>
        
        <div className="text-8xl font-bold text-white font-mono mb-8">
          {remaining}<span className="text-2xl text-slate-500">s</span>
        </div>

        <div className="space-y-4 w-full max-w-xs">
            <button
              onClick={handleStartVerify}
              className="w-full py-4 bg-yellow-500 text-yellow-950 rounded-2xl font-bold text-lg hover:bg-yellow-400 transition-colors flex items-center justify-center gap-2 shadow-lg shadow-yellow-900/20"
            >
              <Camera className="w-6 h-6" />
              Scan Clock Now
            </button>

            <button
              onClick={() => setState(AppState.RINGING)}
              className="w-full py-3 text-slate-500 font-medium hover:text-slate-300 transition-colors"
            >
              Cancel Snooze (Ring Now)
            </button>
        </div>
      </div>
    );
  };

  const renderVerifying = () => (
    <div className="flex flex-col items-center justify-center h-full bg-indigo-950 p-6 animate-in fade-in">
      <div className="w-20 h-20 border-4 border-indigo-400 border-t-transparent rounded-full animate-spin mb-8"></div>
      <h2 className="text-2xl font-bold text-white mb-2">Checking...</h2>
      <p className="text-indigo-200 text-center max-w-xs">Gemini is verifying your clock. Please wait.</p>
    </div>
  );

  const renderSuccess = () => (
    <div className="flex flex-col items-center justify-center h-full bg-emerald-950 p-6 animate-in zoom-in">
      <div className="w-32 h-32 bg-emerald-500 rounded-full flex items-center justify-center mb-8 shadow-2xl shadow-emerald-900">
        <CheckCircle2 className="w-20 h-20 text-white" />
      </div>
      <h1 className="text-4xl font-bold text-white mb-4">Good Morning!</h1>
      <p className="text-emerald-200 text-center max-w-xs mb-12">
        Clock verified. You are free.
      </p>
      
      <button
        onClick={handleReset}
        className="flex items-center gap-2 px-8 py-4 bg-emerald-800 text-emerald-100 rounded-2xl font-bold hover:bg-emerald-700 transition-colors shadow-lg"
      >
        <RotateCcw className="w-5 h-5" />
        Done
      </button>
    </div>
  );

  return (
    <div className="h-full w-full max-w-md mx-auto bg-slate-950 shadow-2xl overflow-hidden relative font-sans">
      {state === AppState.IDLE && renderIdle()}
      {state === AppState.ARMED && renderArmed()}
      {state === AppState.RINGING && renderRinging()}
      {state === AppState.SNOOZED && renderSnoozed()}
      {state === AppState.CAMERA && (
        <CameraScanner onCapture={handleImageCaptured} onCancel={handleCancelCamera} />
      )}
      {state === AppState.VERIFYING && renderVerifying()}
      {state === AppState.SUCCESS && renderSuccess()}
    </div>
  );
};

export default App;