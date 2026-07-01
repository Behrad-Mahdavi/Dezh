'use client';

import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/utils/supabase/client';
import { useAuth } from '@/app/providers';
import { 
  Play, 
  Check, 
  Plus, 
  Trash2, 
  Clock, 
  ChevronRight, 
  AlertCircle, 
  History, 
  BookOpen,
  Calendar,
  Save,
  Dumbbell
} from 'lucide-react';
import RestTimer from '@/components/timer';

const EMPTY_ARRAY: any[] = [];
const EMPTY_OBJECT: Record<string, any> = {};

interface Exercise {
  id: string;
  name: string;
  muscle_group: string | null;
}

interface ProgramExercise {
  id: string;
  exercise_id: string;
  target_sets: number;
  target_reps: string;
  target_rpe: number | null;
  notes: string | null;
  exercise: Exercise;
}

interface ProgramDay {
  id: string;
  day_label: string;
  day_order: number;
}

interface WorkoutProgram {
  id: string;
  title: string;
  is_deload: boolean;
}

interface LoggedSet {
  id?: string;
  set_number: number;
  weight: number | '';
  reps: number | '';
  rpe: number | '';
  is_warmup: boolean;
  is_done?: boolean;
}

export default function WorkoutLogPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const supabase = createClient();

  // Selected state
  const [selectedDayId, setSelectedDayId] = useState<string>('');
  const [logId, setLogId] = useState<string | null>(null);
  
  // Working sets state: exercise_id -> LoggedSet[]
  const [workoutSets, setWorkoutSets] = useState<Record<string, LoggedSet[]>>({});
  const [overallNotes, setOverallNotes] = useState('');
  const [duration, setDuration] = useState<number | ''>('');
  
  // Timer state
  const [showTimer, setShowTimer] = useState(false);
  const [timerDuration, setTimerDuration] = useState(90);

  // Active Program Query
  const { data: activeProgram } = useQuery<WorkoutProgram | null>({
    queryKey: ['activeProgram', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('workout_programs')
        .select('id, title, is_deload')
        .eq('user_id', user?.id)
        .is('end_date', null)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  // Program Days Query
  const { data: programDays = EMPTY_ARRAY } = useQuery<ProgramDay[]>({
    queryKey: ['programDays', activeProgram?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('program_days')
        .select('*')
        .eq('program_id', activeProgram?.id)
        .order('day_order', { ascending: true });
      if (error) throw error;
      return data || [];
    },
    enabled: !!activeProgram?.id,
  });

  // Auto-select first day when days load
  useEffect(() => {
    if (programDays.length > 0 && !selectedDayId) {
      setSelectedDayId(programDays[0].id);
    }
  }, [programDays, selectedDayId]);

  // Program Exercises Query
  const { data: programExercises = EMPTY_ARRAY, isLoading: exercisesLoading } = useQuery<ProgramExercise[]>({
    queryKey: ['programExercises', selectedDayId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('program_exercises')
        .select('*, exercise:exercises(*)')
        .eq('program_day_id', selectedDayId)
        .order('exercise_order', { ascending: true });
      if (error) throw error;
      return data || [];
    },
    enabled: !!selectedDayId,
  });

  // Previous performance Query
  const { data: previousPerformance = EMPTY_OBJECT } = useQuery<Record<string, string>>({
    queryKey: ['previousPerformance', selectedDayId, programExercises],
    queryFn: async () => {
      if (programExercises.length === 0) return {};
      
      const exerciseIds = programExercises.map(pe => pe.exercise_id);
      const results: Record<string, string> = {};

      for (const exId of exerciseIds) {
        // Find latest log sets for this user and exercise
        const { data, error } = await supabase
          .from('workout_log_sets')
          .select('weight, reps, rpe, is_warmup, workout_logs(log_date)')
          .eq('exercise_id', exId)
          .order('created_at', { ascending: false })
          .limit(10); // get last few sets

        if (!error && data && data.length > 0) {
          // Group sets of the same workout log
          const latestLogSets = data.filter(
            (set, _, self) => (set.workout_logs as any)?.log_date === (self[0].workout_logs as any)?.log_date
          );

          if (latestLogSets.length > 0) {
            const formatted = latestLogSets
              .reverse()
              .map(s => `${s.weight}kg × ${s.reps} ${s.is_warmup ? '(W)' : ''}`)
              .join(' | ');
            
            const dateStr = (latestLogSets[0].workout_logs as any)?.log_date;
            results[exId] = `${formatted} (${dateStr})`;
          }
        }
      }
      return results;
    },
    enabled: programExercises.length > 0,
  });

  // Check if today's log already exists
  const { data: todayLog, isLoading: logLoading } = useQuery({
    queryKey: ['todayLog', selectedDayId, user?.id],
    queryFn: async () => {
      const today = new Date().toISOString().split('T')[0];
      const { data, error } = await supabase
        .from('workout_logs')
        .select('*, workout_log_sets(*)')
        .eq('user_id', user?.id)
        .eq('program_day_id', selectedDayId)
        .eq('log_date', today)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!selectedDayId && !!user?.id,
  });

  // Hydrate sets from today's log if it exists
  useEffect(() => {
    if (todayLog) {
      setLogId(todayLog.id);
      setOverallNotes(todayLog.overall_notes || '');
      setDuration(todayLog.duration_minutes || '');

      // Group sets by exercise_id
      const sets: Record<string, LoggedSet[]> = {};
      
      programExercises.forEach(pe => {
        const matchingSets = todayLog.workout_log_sets
          .filter((s: any) => s.exercise_id === pe.exercise_id)
          .sort((a: any, b: any) => a.set_number - b.set_number)
          .map((s: any) => ({
            id: s.id,
            set_number: s.set_number,
            weight: s.weight,
            reps: s.reps,
            rpe: s.rpe || '',
            is_warmup: s.is_warmup,
            is_done: true, // If loaded from db, it's completed
          }));

        if (matchingSets.length > 0) {
          sets[pe.exercise_id] = matchingSets;
        } else {
          // Initialize empty sets based on target_sets
          sets[pe.exercise_id] = Array.from({ length: pe.target_sets }, (_, i) => ({
            set_number: i + 1,
            weight: '',
            reps: '',
            rpe: '',
            is_warmup: false,
          }));
        }
      });
      setWorkoutSets(sets);
    } else {
      setLogId(null);
      setOverallNotes('');
      setDuration('');

      // Initialize empty sets based on program
      const sets: Record<string, LoggedSet[]> = {};
      programExercises.forEach(pe => {
        sets[pe.exercise_id] = Array.from({ length: pe.target_sets }, (_, i) => ({
          set_number: i + 1,
          weight: '',
          reps: '',
          rpe: '',
          is_warmup: false,
        }));
      });
      setWorkoutSets(sets);
    }
  }, [todayLog, programExercises]);

  // Handler to update a specific cell in a set
  const updateSetField = (exerciseId: string, setIndex: number, field: keyof LoggedSet, value: any) => {
    setWorkoutSets(prev => {
      const updatedSets = [...(prev[exerciseId] || [])];
      updatedSets[setIndex] = {
        ...updatedSets[setIndex],
        [field]: value,
      };
      return {
        ...prev,
        [exerciseId]: updatedSets,
      };
    });
  };

  // Add set to exercise
  const addSet = (exerciseId: string) => {
    setWorkoutSets(prev => {
      const currentSets = prev[exerciseId] || [];
      return {
        ...prev,
        [exerciseId]: [
          ...currentSets,
          {
            set_number: currentSets.length + 1,
            weight: '',
            reps: '',
            rpe: '',
            is_warmup: false,
          }
        ]
      };
    });
  };

  // Delete set from exercise
  const deleteSet = (exerciseId: string, setIndex: number) => {
    setWorkoutSets(prev => {
      const currentSets = prev[exerciseId] || [];
      const updated = currentSets
        .filter((_, idx) => idx !== setIndex)
        .map((set, idx) => ({ ...set, set_number: idx + 1 }));
      return {
        ...prev,
        [exerciseId]: updated,
      };
    });
  };

  // Triggered when user marks a set as done
  const handleToggleDone = async (exerciseId: string, setIndex: number) => {
    const currentSet = workoutSets[exerciseId]?.[setIndex];
    if (!currentSet) return;

    // Check if input is valid
    if (currentSet.weight === '' || currentSet.reps === '') {
      alert('لطفاً ابتدا فیلدهای وزن و تکرار را پر کنید.');
      return;
    }

    const nextDoneState = !currentSet.is_done;
    updateSetField(exerciseId, setIndex, 'is_done', nextDoneState);

    // Save dynamically to DB
    let currentLogId = logId;
    const today = new Date().toISOString().split('T')[0];

    try {
      // 1. Create log if it doesn't exist
      if (!currentLogId) {
        const { data: newLog, error } = await supabase
          .from('workout_logs')
          .insert({
            user_id: user?.id,
            program_day_id: selectedDayId,
            log_date: today,
            duration_minutes: duration || null,
            overall_notes: overallNotes || null,
          })
          .select()
          .single();

        if (error) throw error;
        currentLogId = newLog.id;
        setLogId(newLog.id);
      }

      // 2. Save set to DB
      if (nextDoneState) {
        // Insert set
        const { data: newSet, error } = await supabase
          .from('workout_log_sets')
          .insert({
            workout_log_id: currentLogId,
            exercise_id: exerciseId,
            set_number: currentSet.set_number,
            weight: Number(currentSet.weight),
            reps: Number(currentSet.reps),
            rpe: currentSet.rpe !== '' ? Number(currentSet.rpe) : null,
            is_warmup: currentSet.is_warmup,
          })
          .select()
          .single();

        if (error) throw error;
        // Save set ID
        updateSetField(exerciseId, setIndex, 'id', newSet.id);
        
        // Trigger timer
        setTimerDuration(90);
        setShowTimer(true);
      } else {
        // Delete set if unchecked
        if (currentSet.id) {
          const { error } = await supabase
            .from('workout_log_sets')
            .delete()
            .eq('id', currentSet.id);
          
          if (error) throw error;
          updateSetField(exerciseId, setIndex, 'id', undefined);
        }
      }
    } catch (e) {
      console.error(e);
      alert('خطا در ذخیره‌سازی داده‌ها.');
      updateSetField(exerciseId, setIndex, 'is_done', !nextDoneState); // Revert UI
    }
  };

  // Save Workout Log Notes / Duration
  const saveWorkoutLogDetails = async () => {
    if (!logId) {
      alert('ابتدا حداقل یک ست را کامل کنید تا تمرین ایجاد شود.');
      return;
    }

    try {
      const { error } = await supabase
        .from('workout_logs')
        .update({
          duration_minutes: duration !== '' ? Number(duration) : null,
          overall_notes: overallNotes || null,
        })
        .eq('id', logId);

      if (error) throw error;
      alert('جزئیات تمرین با موفقیت ذخیره شد.');
      queryClient.invalidateQueries({ queryKey: ['todayLog'] });
    } catch (e: any) {
      alert('خطا در ذخیره‌سازی: ' + e.message);
    }
  };

  if (!activeProgram) {
    return (
      <div className="flex flex-col items-center justify-center py-16 bg-card border border-border rounded-xl text-center p-6">
        <AlertCircle className="w-12 h-12 text-muted-foreground mb-4 opacity-75" />
        <h3 className="text-lg font-bold text-foreground mb-2">برنامه تمرینی فعالی یافت نشد</h3>
        <p className="text-sm text-muted-foreground max-w-md mb-6">
          شما در حال حاضر هیچ برنامه فعال و بدون تاریخ پایانی ندارید. لطفاً ابتدا از بخش «برنامه‌ها»، یک برنامه جدید بسازید یا برنامه قبلی را فعال کنید.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Program & Day Selector */}
      <div className="bg-card border border-border p-5 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Calendar className="w-4 h-4 text-muted-foreground" />
            <span className="text-xs text-muted-foreground font-semibold">برنامه فعال:</span>
            <span className="text-xs font-bold bg-primary/10 text-primary px-2 py-0.5 rounded">
              {activeProgram.title} {activeProgram.is_deload && ' (Deload)'}
            </span>
          </div>
          <h2 className="text-xl font-extrabold text-foreground">جلسه تمرینی امروز</h2>
        </div>

        <div className="flex items-center gap-3">
          <label className="text-sm text-muted-foreground whitespace-nowrap">انتخاب روز:</label>
          <select
            value={selectedDayId}
            onChange={(e) => {
              setSelectedDayId(e.target.value);
              setLogId(null);
            }}
            className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
          >
            {programDays.map((day) => (
              <option key={day.id} value={day.id}>
                {day.day_label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {exercisesLoading || logLoading ? (
        <div className="flex justify-center py-12">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : programExercises.length === 0 ? (
        <div className="text-center py-12 bg-card border border-border rounded-xl">
          <BookOpen className="mx-auto h-12 w-12 text-muted-foreground mb-3 opacity-50" />
          <p className="text-sm text-muted-foreground">هیچ حرکتی برای این روز برنامه‌ریزی نشده است.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Exercises Logs List */}
          {programExercises.map((pe) => {
            const exSets = workoutSets[pe.exercise_id] || [];
            return (
              <div key={pe.id} className="bg-card border border-border rounded-xl overflow-hidden shadow-sm">
                {/* Header */}
                <div className="p-4 bg-muted/30 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-base text-foreground flex items-center gap-2">
                      <Dumbbell className="w-4 h-4 text-primary" />
                      {pe.exercise.name}
                    </h3>
                    {pe.notes && <p className="text-xs text-muted-foreground mt-1">توضیح: {pe.notes}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground font-semibold">
                    <span>هدف: {pe.target_sets} ست × {pe.target_reps} تکرار {pe.target_rpe ? `(RPE: ${pe.target_rpe})` : ''}</span>
                  </div>
                </div>

                {/* Body Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-sm">
                    <thead>
                      <tr className="border-b border-border text-muted-foreground text-xs font-semibold bg-muted/10">
                        <th className="px-4 py-2 text-center w-12">ست</th>
                        <th className="px-4 py-2 w-20 text-center">گرم‌کردنی</th>
                        <th className="px-4 py-2">وزن (ک‌گ)</th>
                        <th className="px-4 py-2">تکرار</th>
                        <th className="px-4 py-2 w-24">RPE</th>
                        <th className="px-4 py-2 w-16 text-center">ثبت</th>
                        <th className="px-4 py-2 w-12 text-center">حذف</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {exSets.map((set, idx) => (
                        <tr key={idx} className={set.is_done ? 'bg-muted/10' : ''}>
                          <td className="px-4 py-2.5 text-center font-bold font-mono text-muted-foreground">{set.set_number}</td>
                          <td className="px-4 py-2.5 text-center">
                            <input
                              type="checkbox"
                              disabled={set.is_done}
                              checked={set.is_warmup}
                              onChange={(e) => updateSetField(pe.exercise_id, idx, 'is_warmup', e.target.checked)}
                              className="rounded border-input text-primary focus:ring-ring h-4 w-4 bg-background"
                            />
                          </td>
                          <td className="px-4 py-2.5">
                            <input
                              type="number"
                              disabled={set.is_done}
                              value={set.weight}
                              onChange={(e) => updateSetField(pe.exercise_id, idx, 'weight', e.target.value !== '' ? Number(e.target.value) : '')}
                              className="block w-20 rounded-md border border-input bg-background px-2 py-1 text-center font-mono text-sm focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                              placeholder="0"
                            />
                          </td>
                          <td className="px-4 py-2.5">
                            <input
                              type="number"
                              disabled={set.is_done}
                              value={set.reps}
                              onChange={(e) => updateSetField(pe.exercise_id, idx, 'reps', e.target.value !== '' ? Number(e.target.value) : '')}
                              className="block w-16 rounded-md border border-input bg-background px-2 py-1 text-center font-mono text-sm focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                              placeholder="0"
                            />
                          </td>
                          <td className="px-4 py-2.5">
                            <input
                              type="number"
                              disabled={set.is_done}
                              value={set.rpe}
                              onChange={(e) => updateSetField(pe.exercise_id, idx, 'rpe', e.target.value !== '' ? Number(e.target.value) : '')}
                              className="block w-16 rounded-md border border-input bg-background px-2 py-1 text-center font-mono text-sm focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                              placeholder="1-10"
                              min="1"
                              max="10"
                              step="0.5"
                            />
                          </td>
                          <td className="px-4 py-2.5 text-center">
                            <button
                              type="button"
                              onClick={() => handleToggleDone(pe.exercise_id, idx)}
                              className={`p-1.5 rounded-full border transition-all ${
                                set.is_done
                                  ? 'bg-emerald-500 text-white border-emerald-500'
                                  : 'bg-background hover:bg-muted text-muted-foreground border-border hover:text-foreground'
                              }`}
                            >
                              <Check className="w-4 h-4" />
                            </button>
                          </td>
                          <td className="px-4 py-2.5 text-center">
                            <button
                              type="button"
                              disabled={set.is_done}
                              onClick={() => deleteSet(pe.exercise_id, idx)}
                              className="p-1 rounded text-muted-foreground hover:text-destructive transition-colors disabled:opacity-30"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Footer Controls */}
                <div className="p-3 bg-muted/10 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                  <button
                    onClick={() => addSet(pe.exercise_id)}
                    className="flex items-center gap-1 hover:text-foreground text-muted-foreground font-semibold py-1 px-3 border border-border bg-background hover:bg-muted transition-colors rounded-lg"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>افزودن ست جدید</span>
                  </button>

                  {previousPerformance[pe.exercise_id] ? (
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <History className="w-3.5 h-3.5" />
                      <span>دفعه قبل: {previousPerformance[pe.exercise_id]}</span>
                    </div>
                  ) : (
                    <span className="text-muted-foreground">سابقه تمرینی قبلی ثبت نشده.</span>
                  )}
                </div>
              </div>
            );
          })}

          {/* Session Notes & Duration */}
          <div className="bg-card border border-border p-5 rounded-xl space-y-4">
            <h3 className="font-bold text-base text-foreground">ثبت نهایی جلسه تمرین</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-foreground mb-1">یادداشت کلی جلسه</label>
                <textarea
                  value={overallNotes}
                  onChange={(e) => setOverallNotes(e.target.value)}
                  className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring h-20 resize-none"
                  placeholder="مثال: حس تمرین خوب بود، انرژی کافی داشتم..."
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">مدت زمان تمرین (دقیقه)</label>
                <input
                  type="number"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value !== '' ? Number(e.target.value) : '')}
                  className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring font-mono"
                  placeholder="مثال: 60"
                />
                
                <button
                  type="button"
                  onClick={saveWorkoutLogDetails}
                  disabled={!logId}
                  className="mt-4 flex w-full justify-center items-center gap-2 rounded-lg bg-primary py-2.5 px-4 text-sm font-semibold text-primary-foreground shadow-sm hover:opacity-90 disabled:opacity-50 transition-opacity"
                >
                  <Save className="w-4 h-4" />
                  <span>ذخیره نهایی جلسه</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Rest Timer */}
      {showTimer && (
        <RestTimer
          initialSeconds={timerDuration}
          onClose={() => setShowTimer(false)}
        />
      )}
    </div>
  );
}
