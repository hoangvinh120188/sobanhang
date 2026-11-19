/*
 * Adapted from Repstack (https://github.com/wulfland/Repstack)
 * Copyright (c) 2026 Repstack Contributors - MIT License
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { playRestChime, unlockAudio } from '../lib/sound';

const STORAGE_KEY = 'sotap.restTimer';

interface PersistedTimer {
  endAt: number | null;
  totalDuration: number;
  pausedRemaining: number | null;
}

function loadTimer(): PersistedTimer | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedTimer>;
    if (typeof parsed.totalDuration !== 'number') return null;
    return {
      endAt: typeof parsed.endAt === 'number' ? parsed.endAt : null,
      totalDuration: parsed.totalDuration,
      pausedRemaining: typeof parsed.pausedRemaining === 'number' ? parsed.pausedRemaining : null,
    };
  } catch {
    return null;
  }
}

function saveTimer(state: PersistedTimer | null) {
  try {
    if (!state) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Bỏ qua khi trình duyệt chặn localStorage
  }
}

export interface UseRestTimerOptions {
  defaultRestSeconds?: number;
  audioEnabled?: boolean;
  vibrationEnabled?: boolean;
}

export interface UseRestTimerReturn {
  timeRemaining: number;
  totalDuration: number;
  isRunning: boolean;
  isPaused: boolean;
  isComplete: boolean;
  startTimer: (seconds?: number) => void;
  pauseTimer: () => void;
  resumeTimer: () => void;
  stopTimer: () => void;
  extendTimer: (deltaSeconds: number) => void;
}

export function useRestTimer(options: UseRestTimerOptions = {}): UseRestTimerReturn {
  const { defaultRestSeconds = 90, audioEnabled = true, vibrationEnabled = true } = options;

  const initial = loadTimer();
  const initialRemaining = initial
    ? initial.pausedRemaining !== null
      ? initial.pausedRemaining
      : initial.endAt !== null
        ? Math.max(0, Math.ceil((initial.endAt - Date.now()) / 1000))
        : 0
    : 0;

  const [timeRemaining, setTimeRemaining] = useState<number>(initialRemaining);
  const [totalDuration, setTotalDuration] = useState<number>(initial?.totalDuration ?? defaultRestSeconds);
  const [isRunning, setIsRunning] = useState<boolean>(
    !!initial && (initial.pausedRemaining !== null || (initial.endAt !== null && initialRemaining > 0)),
  );
  const [isPaused, setIsPaused] = useState<boolean>(!!initial && initial.pausedRemaining !== null);
  const [isComplete, setIsComplete] = useState<boolean>(
    !!initial && initial.pausedRemaining === null && initial.endAt !== null && initialRemaining <= 0,
  );

  const endTimeRef = useRef<number | null>(initial?.endAt ?? null);
  const pausedRemainingRef = useRef<number>(initial?.pausedRemaining ?? 0);
  const totalDurationRef = useRef<number>(initial?.totalDuration ?? defaultRestSeconds);
  const hasAlertedRef = useRef(false);

  const playAlert = useCallback(() => {
    if (hasAlertedRef.current) return;
    hasAlertedRef.current = true;

    if (vibrationEnabled && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([200, 100, 200]);
      } catch {
        // Bỏ qua nếu thiết bị chặn rung
      }
    }
    if (audioEnabled) {
      playRestChime();
    }
  }, [audioEnabled, vibrationEnabled]);

  const calculateRemaining = useCallback(() => {
    if (!endTimeRef.current) return 0;
    return Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000));
  }, []);

  useEffect(() => {
    if (!isRunning || isPaused) return;

    const tick = () => {
      const remaining = calculateRemaining();
      setTimeRemaining(remaining);
      if (remaining <= 0) {
        setIsRunning(false);
        setIsComplete(true);
        saveTimer(null);
        playAlert();
      }
    };

    const immediateId = window.setTimeout(tick, 0);
    const intervalId = window.setInterval(tick, 250);

    return () => {
      window.clearTimeout(immediateId);
      window.clearInterval(intervalId);
    };
  }, [isRunning, isPaused, calculateRemaining, playAlert]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && isRunning && !isPaused) {
        const remaining = calculateRemaining();
        setTimeRemaining(remaining);
        if (remaining <= 0) {
          setIsRunning(false);
          setIsComplete(true);
          saveTimer(null);
          playAlert();
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [isRunning, isPaused, calculateRemaining, playAlert]);

  const startTimer = useCallback(
    (seconds?: number) => {
      unlockAudio();
      const duration = Math.max(5, Math.round(seconds ?? defaultRestSeconds));
      const endAt = Date.now() + duration * 1000;
      endTimeRef.current = endAt;
      totalDurationRef.current = duration;
      hasAlertedRef.current = false;
      setTotalDuration(duration);
      setTimeRemaining(duration);
      setIsRunning(true);
      setIsPaused(false);
      setIsComplete(false);
      saveTimer({ endAt, totalDuration: duration, pausedRemaining: null });
    },
    [defaultRestSeconds],
  );

  const pauseTimer = useCallback(() => {
    const rem = calculateRemaining();
    pausedRemainingRef.current = rem;
    endTimeRef.current = null;
    setTimeRemaining(rem);
    setIsPaused(true);
    saveTimer({
      endAt: null,
      totalDuration: totalDurationRef.current,
      pausedRemaining: rem,
    });
  }, [calculateRemaining]);

  const resumeTimer = useCallback(() => {
    unlockAudio();
    const rem = pausedRemainingRef.current;
    const endAt = Date.now() + rem * 1000;
    endTimeRef.current = endAt;
    setIsPaused(false);
    setIsRunning(true);
    saveTimer({
      endAt,
      totalDuration: totalDurationRef.current,
      pausedRemaining: null,
    });
  }, []);

  const stopTimer = useCallback(() => {
    endTimeRef.current = null;
    pausedRemainingRef.current = 0;
    setIsRunning(false);
    setIsPaused(false);
    setIsComplete(false);
    setTimeRemaining(0);
    saveTimer(null);
  }, []);

  const extendTimer = useCallback(
    (deltaSeconds: number) => {
      unlockAudio();
      if (isPaused) {
        const next = Math.max(5, pausedRemainingRef.current + deltaSeconds);
        pausedRemainingRef.current = next;
        totalDurationRef.current = Math.max(totalDurationRef.current, next);
        setTotalDuration(totalDurationRef.current);
        setTimeRemaining(next);
        saveTimer({
          endAt: null,
          totalDuration: totalDurationRef.current,
          pausedRemaining: next,
        });
        return;
      }

      const baseEnd = endTimeRef.current ?? Date.now();
      const nextEnd = Math.max(Date.now() + 1000, baseEnd + deltaSeconds * 1000);
      endTimeRef.current = nextEnd;
      const nextRemaining = Math.max(1, Math.ceil((nextEnd - Date.now()) / 1000));
      totalDurationRef.current = Math.max(totalDurationRef.current, nextRemaining);
      hasAlertedRef.current = false;
      setTotalDuration(totalDurationRef.current);
      setTimeRemaining(nextRemaining);
      setIsRunning(true);
      setIsComplete(false);
      saveTimer({
        endAt: nextEnd,
        totalDuration: totalDurationRef.current,
        pausedRemaining: null,
      });
    },
    [isPaused],
  );

  return {
    timeRemaining,
    totalDuration,
    isRunning,
    isPaused,
    isComplete,
    startTimer,
    pauseTimer,
    resumeTimer,
    stopTimer,
    extendTimer,
  };
}
