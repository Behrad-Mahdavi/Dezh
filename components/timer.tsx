'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, RotateCcw, X, Plus, Minus } from 'lucide-react';

interface TimerProps {
  initialSeconds?: number;
  onClose: () => void;
}

export default function RestTimer({ initialSeconds = 90, onClose }: TimerProps) {
  const [seconds, setSeconds] = useState(initialSeconds);
  const [isActive, setIsActive] = useState(true);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isActive && seconds > 0) {
      timerRef.current = setInterval(() => {
        setSeconds((prev) => prev - 1);
      }, 1000);
    } else if (seconds === 0) {
      if (timerRef.current) clearInterval(timerRef.current);
      // Play a subtle notification tone if possible
      try {
        const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5 note
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.35);
      } catch (e) {
        console.log('Audio feedback not supported or allowed', e);
      }
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isActive, seconds]);

  const toggle = () => setIsActive(!isActive);
  const reset = () => {
    setSeconds(initialSeconds);
    setIsActive(true);
  };
  const addTime = () => setSeconds((prev) => prev + 30);
  const subtractTime = () => setSeconds((prev) => Math.max(0, prev - 30));

  const formatTime = (time: number) => {
    const mins = Math.floor(time / 60);
    const secs = time % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed bottom-20 md:bottom-6 left-6 z-40 bg-card border border-border px-5 py-3.5 rounded-xl shadow-lg flex items-center gap-4 animate-timer-pulse select-none">
      <div className="flex flex-col">
        <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">تایمر استراحت</span>
        <span className={`text-xl font-bold font-mono tracking-tight ${seconds === 0 ? 'text-destructive' : 'text-foreground'}`}>
          {formatTime(seconds)}
        </span>
      </div>

      <div className="flex items-center gap-1.5 border-r border-border pr-3">
        <button
          onClick={toggle}
          className="p-1.5 rounded-md hover:bg-muted text-foreground transition-colors"
          title={isActive ? 'توقف' : 'شروع'}
        >
          {isActive ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
        </button>

        <button
          onClick={reset}
          className="p-1.5 rounded-md hover:bg-muted text-foreground transition-colors"
          title="ریست"
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        <button
          onClick={addTime}
          className="p-1.5 rounded-md hover:bg-muted text-foreground transition-colors"
          title="+۳۰ ثانیه"
        >
          <Plus className="w-4 h-4" />
        </button>

        <button
          onClick={subtractTime}
          className="p-1.5 rounded-md hover:bg-muted text-foreground transition-colors"
          title="-۳۰ ثانیه"
        >
          <Minus className="w-4 h-4" />
        </button>

        <button
          onClick={onClose}
          className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors mr-1"
          title="بستن"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
