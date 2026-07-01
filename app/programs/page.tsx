'use client';

import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/utils/supabase/client';
import { useAuth } from '@/app/providers';
import { 
  FolderGit2, 
  Plus, 
  Trash2, 
  Archive, 
  Check, 
  X, 
  Sparkles, 
  AlertCircle, 
  Dumbbell, 
  Apple, 
  ChevronDown,
  Info
} from 'lucide-react';

interface Profile {
  id: string;
  full_name: string | null;
  role: 'member' | 'coach';
}

interface Exercise {
  id: string;
  name: string;
}

interface ProgramExerciseInput {
  exercise_id: string;
  target_sets: number;
  target_reps: string;
  target_rpe: number | '';
  notes: string;
}

interface ProgramDayInput {
  day_label: string;
  day_order: number;
  exercises: ProgramExerciseInput[];
}

export default function ProgramsPage() {
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();
  const supabase = createClient();

  const today = new Date().toISOString().split('T')[0];

  // Tab state
  const [activeTab, setActiveTab] = useState<'workout' | 'nutrition'>('workout');
  
  // Target user (coach can choose a member to manage)
  const [targetUserId, setTargetUserId] = useState<string>('');

  // Form toggle states
  const [showNewWorkoutForm, setShowNewWorkoutForm] = useState(false);
  const [showNewNutritionForm, setShowNewNutritionForm] = useState(false);

  // 1. Workout Program Form states
  const [programTitle, setProgramTitle] = useState('');
  const [programStartDate, setProgramStartDate] = useState(today);
  const [programDays, setProgramDays] = useState<ProgramDayInput[]>([
    { day_label: 'روز A', day_order: 1, exercises: [] }
  ]);

  // 2. Nutrition Plan Form states
  const [nutritionTitle, setNutritionTitle] = useState('');
  const [nutriCal, setNutriCal] = useState<number | ''>('');
  const [nutriProt, setNutriProt] = useState<number | ''>('');
  const [nutriCarb, setNutriCarb] = useState<number | ''>('');
  const [nutriFat, setNutriFat] = useState<number | ''>('');
  const [nutriStart, setNutriStart] = useState(today);

  // Set initial target user to current user
  useEffect(() => {
    if (user?.id && !targetUserId) {
      setTargetUserId(user.id);
    }
  }, [user, targetUserId]);

  // Fetch all users (only if current user is coach)
  const { data: usersList = [] } = useQuery<Profile[]>({
    queryKey: ['profilesList'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, role')
        .order('full_name', { ascending: true });
      if (error) throw error;
      return data || [];
    },
    enabled: profile?.role === 'coach',
  });

  // Fetch Exercises library for dropdowns
  const { data: exerciseLibrary = [] } = useQuery<Exercise[]>({
    queryKey: ['exercisesLibrary'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('exercises')
        .select('id, name')
        .order('name', { ascending: true });
      if (error) throw error;
      return data || [];
    },
  });

  // 3. Fetch Workout Programs for selected target user
  const { data: workoutPrograms = [], isLoading: wpLoading } = useQuery({
    queryKey: ['workoutPrograms', targetUserId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('workout_programs')
        .select('*, program_days(*, program_exercises(*, exercises(*)))')
        .eq('user_id', targetUserId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data || [];
    },
    enabled: !!targetUserId,
  });

  // Active & Archived programs split
  const activeWorkoutProgram = workoutPrograms.find(wp => wp.end_date === null);
  const archivedWorkoutPrograms = workoutPrograms.filter(wp => wp.end_date !== null);

  // 4. Fetch Nutrition Plans for selected target user
  const { data: nutritionPlans = [], isLoading: npLoading } = useQuery({
    queryKey: ['nutritionPlans', targetUserId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('nutrition_plans')
        .select('*')
        .eq('user_id', targetUserId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data || [];
    },
    enabled: !!targetUserId,
  });

  const activeNutritionPlan = nutritionPlans.find(np => np.end_date === null);
  const archivedNutritionPlans = nutritionPlans.filter(np => np.end_date !== null);

  // Mutations
  // Create workout program mutation
  const createWorkoutProgramMutation = useMutation({
    mutationFn: async () => {
      // 1. Insert workout program
      const { data: program, error: pError } = await supabase
        .from('workout_programs')
        .insert({
          user_id: targetUserId,
          title: programTitle.trim(),
          start_date: programStartDate,
        })
        .select()
        .single();

      if (pError) throw pError;

      // 2. Insert program days
      for (const day of programDays) {
        const { data: pDay, error: dError } = await supabase
          .from('program_days')
          .insert({
            program_id: program.id,
            day_label: day.day_label.trim(),
            day_order: day.day_order,
          })
          .select()
          .single();

        if (dError) throw dError;

        // 3. Insert exercises for this day
        if (day.exercises.length > 0) {
          const exercisesToInsert = day.exercises.map((ex, idx) => ({
            program_day_id: pDay.id,
            exercise_id: ex.exercise_id,
            target_sets: ex.target_sets,
            target_reps: ex.target_reps.trim(),
            target_rpe: ex.target_rpe !== '' ? Number(ex.target_rpe) : null,
            exercise_order: idx + 1,
            notes: ex.notes.trim() || null,
          }));

          const { error: eError } = await supabase
            .from('program_exercises')
            .insert(exercisesToInsert);

          if (eError) throw eError;
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workoutPrograms', targetUserId] });
      setShowNewWorkoutForm(false);
      resetWorkoutForm();
      alert('برنامه تمرینی با موفقیت ثبت شد.');
    },
    onError: (err: any) => {
      alert('خطا در ایجاد برنامه: ' + err.message);
    }
  });

  const resetWorkoutForm = () => {
    setProgramTitle('');
    setProgramStartDate(today);
    setProgramDays([{ day_label: 'روز A', day_order: 1, exercises: [] }]);
  };

  // End workout program
  const endWorkoutProgramMutation = useMutation({
    mutationFn: async (programId: string) => {
      const { error } = await supabase
        .from('workout_programs')
        .update({ end_date: today })
        .eq('id', programId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workoutPrograms', targetUserId] });
    },
  });

  // Toggle Deload workout program
  const toggleDeloadMutation = useMutation({
    mutationFn: async ({ id, value }: { id: string; value: boolean }) => {
      const { error } = await supabase
        .from('workout_programs')
        .update({ is_deload: value })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workoutPrograms', targetUserId] });
    },
  });

  // Create nutrition plan mutation
  const createNutritionPlanMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('nutrition_plans')
        .insert({
          user_id: targetUserId,
          title: nutritionTitle.trim(),
          target_calories: Number(nutriCal),
          target_protein_g: Number(nutriProt),
          target_carbs_g: Number(nutriCarb),
          target_fat_g: Number(nutriFat),
          start_date: nutriStart,
        });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nutritionPlans', targetUserId] });
      setShowNewNutritionForm(false);
      resetNutritionForm();
      alert('برنامه غذایی با موفقیت ایجاد شد.');
    },
    onError: (err: any) => {
      alert('خطا در ثبت: ' + err.message);
    }
  });

  const resetNutritionForm = () => {
    setNutritionTitle('');
    setNutriCal('');
    setNutriProt('');
    setNutriCarb('');
    setNutriFat('');
    setNutriStart(today);
  };

  // End nutrition plan
  const endNutritionPlanMutation = useMutation({
    mutationFn: async (planId: string) => {
      const { error } = await supabase
        .from('nutrition_plans')
        .update({ end_date: today })
        .eq('id', planId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nutritionPlans', targetUserId] });
    },
  });

  // Form Builders helper functions
  const addDay = () => {
    setProgramDays(prev => [
      ...prev,
      {
        day_label: `روز ${String.fromCharCode(65 + prev.length)}`, // Day A, Day B, etc.
        day_order: prev.length + 1,
        exercises: [],
      }
    ]);
  };

  const removeDay = (dayIndex: number) => {
    setProgramDays(prev => 
      prev
        .filter((_, idx) => idx !== dayIndex)
        .map((day, idx) => ({ ...day, day_order: idx + 1 }))
    );
  };

  const updateDayLabel = (dayIndex: number, label: string) => {
    setProgramDays(prev => {
      const updated = [...prev];
      updated[dayIndex].day_label = label;
      return updated;
    });
  };

  const addExerciseToDay = (dayIndex: number) => {
    if (exerciseLibrary.length === 0) {
      alert('ابتدا حداقل یک حرکت در بخش کتابخانه حرکات بسازید.');
      return;
    }
    setProgramDays(prev => {
      const updated = [...prev];
      updated[dayIndex].exercises = [
        ...updated[dayIndex].exercises,
        {
          exercise_id: exerciseLibrary[0].id,
          target_sets: 3,
          target_reps: '8-12',
          target_rpe: '',
          notes: '',
        }
      ];
      return updated;
    });
  };

  const removeExerciseFromDay = (dayIndex: number, exIndex: number) => {
    setProgramDays(prev => {
      const updated = [...prev];
      updated[dayIndex].exercises = updated[dayIndex].exercises.filter((_, idx) => idx !== exIndex);
      return updated;
    });
  };

  const updateExerciseField = (dayIndex: number, exIndex: number, field: keyof ProgramExerciseInput, value: any) => {
    setProgramDays(prev => {
      const updated = [...prev];
      updated[dayIndex].exercises[exIndex] = {
        ...updated[dayIndex].exercises[exIndex],
        [field]: value
      };
      return updated;
    });
  };

  return (
    <div className="space-y-6">
      {/* Target User Switcher for Coach */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">مدیریت برنامه‌ها</h2>
          <p className="text-sm text-muted-foreground">هدف‌گذاری، نوشتن برنامه‌های تمرینی هفتگی و برنامه‌ریزی تغذیه.</p>
        </div>

        {profile?.role === 'coach' && (
          <div className="flex items-center gap-3 bg-card border border-border px-4 py-2.5 rounded-xl shadow-sm">
            <span className="text-xs font-semibold text-muted-foreground whitespace-nowrap">مدیریت برنامه برای:</span>
            <select
              value={targetUserId}
              onChange={(e) => {
                setTargetUserId(e.target.value);
                setShowNewWorkoutForm(false);
                setShowNewNutritionForm(false);
              }}
              className="block w-full rounded-lg border border-input bg-background px-3 py-1.5 text-xs text-foreground focus:outline-none"
            >
              {usersList.map((userProfile) => (
                <option key={userProfile.id} value={userProfile.id}>
                  {userProfile.full_name} ({userProfile.role === 'coach' ? 'مربی' : 'ورزشکار'})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Main Tab Controls */}
      <div className="flex border-b border-border">
        <button
          onClick={() => setActiveTab('workout')}
          className={`flex items-center gap-2 pb-3 px-6 text-sm font-semibold border-b-2 transition-all ${
            activeTab === 'workout'
              ? 'border-primary text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Dumbbell className="w-4 h-4" />
          <span>برنامه‌های تمرینی</span>
        </button>
        <button
          onClick={() => setActiveTab('nutrition')}
          className={`flex items-center gap-2 pb-3 px-6 text-sm font-semibold border-b-2 transition-all ${
            activeTab === 'nutrition'
              ? 'border-primary text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Apple className="w-4 h-4" />
          <span>برنامه‌های غذایی (کالری/ماکرو)</span>
        </button>
      </div>

      {/* WORKOUT TAB */}
      {activeTab === 'workout' && (
        <div className="space-y-6">
          {/* Active Program Card */}
          {wpLoading ? (
            <div className="flex justify-center py-12">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : activeWorkoutProgram ? (
            <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
              <div className="p-5 border-b border-border bg-muted/20 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] bg-emerald-500 text-white font-bold px-2 py-0.5 rounded uppercase tracking-wider">برنامه فعال فعلی</span>
                    {activeWorkoutProgram.is_deload && (
                      <span className="text-[10px] bg-amber-500 text-white font-bold px-2 py-0.5 rounded">Deload</span>
                    )}
                  </div>
                  <h3 className="text-lg font-bold text-foreground">{activeWorkoutProgram.title}</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">شروع شده در تاریخ {activeWorkoutProgram.start_date}</p>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    onClick={() => toggleDeloadMutation.mutate({ id: activeWorkoutProgram.id, value: !activeWorkoutProgram.is_deload })}
                    className={`px-3 py-1.5 border rounded-lg text-xs font-semibold transition-all ${
                      activeWorkoutProgram.is_deload
                        ? 'bg-amber-500/10 border-amber-500 text-amber-500'
                        : 'bg-background hover:bg-muted border-border text-foreground'
                    }`}
                  >
                    {activeWorkoutProgram.is_deload ? 'لغو دیلود' : 'تنظیم به عنوان دیلود'}
                  </button>

                  <button
                    onClick={() => {
                      if (confirm('آیا مایلید به این برنامه پایان دهید؟ این کار آن را آرشیو می‌کند.')) {
                        endWorkoutProgramMutation.mutate(activeWorkoutProgram.id);
                      }
                    }}
                    className="px-3 py-1.5 bg-destructive text-destructive-foreground hover:opacity-90 rounded-lg text-xs font-semibold transition-opacity"
                  >
                    پایان دادن به برنامه
                  </button>
                </div>
              </div>

              {/* Day & Exercises List inside Active Program */}
              <div className="p-5 space-y-6 divide-y divide-border">
                {activeWorkoutProgram.program_days.map((day: any, idx: number) => (
                  <div key={day.id} className={`${idx > 0 ? 'pt-5' : ''}`}>
                    <h4 className="font-bold text-sm text-foreground mb-3">{day.day_label}</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {day.program_exercises.map((pe: any) => (
                        <div key={pe.id} className="p-3 bg-muted/30 border border-border/80 rounded-lg text-xs">
                          <span className="font-bold text-foreground block mb-1">{pe.exercises.name}</span>
                          <span className="text-muted-foreground">{pe.target_sets} ست × {pe.target_reps} تکرار {pe.target_rpe ? `| RPE: ${pe.target_rpe}` : ''}</span>
                          {pe.notes && <span className="block text-[10px] text-muted-foreground mt-1 bg-background/50 p-1.5 border border-border/30 rounded">{pe.notes}</span>}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-center py-12 bg-card border border-border rounded-xl">
              <FolderGit2 className="mx-auto h-12 w-12 text-muted-foreground mb-3 opacity-50" />
              <p className="text-sm text-muted-foreground">برنامه تمرینی فعالی ثبت نشده است.</p>
              {!showNewWorkoutForm && (
                <button
                  onClick={() => setShowNewWorkoutForm(true)}
                  className="mt-4 flex items-center justify-center gap-2 bg-primary text-primary-foreground hover:opacity-90 px-4 py-2.5 rounded-lg text-xs font-semibold mx-auto transition-opacity"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>ساخت برنامه جدید</span>
                </button>
              )}
            </div>
          )}

          {/* Form to create a New Program */}
          {showNewWorkoutForm && (
            <div className="bg-card border border-border p-6 rounded-xl shadow-sm space-y-6">
              <div className="flex justify-between items-center pb-3 border-b border-border">
                <h3 className="font-bold text-base text-foreground">ایجاد برنامه تمرینی جدید</h3>
                <button onClick={() => setShowNewWorkoutForm(false)} className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">نام/عنوان برنامه</label>
                  <input
                    type="text"
                    required
                    value={programTitle}
                    onChange={(e) => setProgramTitle(e.target.value)}
                    className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-ring"
                    placeholder="مثال: برنامه ۴ روزه حجم پاییزی"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">تاریخ شروع برنامه</label>
                  <input
                    type="date"
                    required
                    value={programStartDate}
                    onChange={(e) => setProgramStartDate(e.target.value)}
                    className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-ring font-mono"
                  />
                </div>
              </div>

              {/* Days Config Builder */}
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-foreground">پیکربندی روزهای تمرین:</h4>
                  <button
                    type="button"
                    onClick={addDay}
                    className="flex items-center gap-1.5 text-xs text-primary font-semibold hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>افزودن روز جدید</span>
                  </button>
                </div>

                {programDays.map((day, dIdx) => (
                  <div key={dIdx} className="border border-border p-5 rounded-lg space-y-4 bg-muted/10">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex-1 max-w-[200px]">
                        <input
                          type="text"
                          required
                          value={day.day_label}
                          onChange={(e) => updateDayLabel(dIdx, e.target.value)}
                          className="block w-full rounded-lg border border-input bg-background px-3 py-1.5 text-xs text-foreground font-semibold"
                          placeholder="نام روز"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => removeDay(dIdx)}
                        className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                        title="حذف این روز"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Exercises list configuration for this day */}
                    <div className="space-y-3">
                      {day.exercises.map((ex, eIdx) => (
                        <div key={eIdx} className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-3 bg-background border border-border rounded-lg items-end">
                          <div className="sm:col-span-4">
                            <label className="block text-[10px] font-semibold text-muted-foreground mb-0.5">انتخاب حرکت</label>
                            <select
                              value={ex.exercise_id}
                              onChange={(e) => updateExerciseField(dIdx, eIdx, 'exercise_id', e.target.value)}
                              className="block w-full rounded-lg border border-input bg-background px-3 py-1.5 text-xs text-foreground focus:outline-none"
                            >
                              {exerciseLibrary.map((libEx) => (
                                <option key={libEx.id} value={libEx.id}>
                                  {libEx.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-semibold text-muted-foreground mb-0.5">ست‌های هدف</label>
                            <input
                              type="number"
                              required
                              value={ex.target_sets}
                              onChange={(e) => updateExerciseField(dIdx, eIdx, 'target_sets', Number(e.target.value))}
                              className="block w-full rounded-lg border border-input bg-background px-3 py-1 text-xs text-foreground font-mono text-center"
                              min="1"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-semibold text-muted-foreground mb-0.5">تکرار هدف (رنج)</label>
                            <input
                              type="text"
                              required
                              value={ex.target_reps}
                              onChange={(e) => updateExerciseField(dIdx, eIdx, 'target_reps', e.target.value)}
                              className="block w-full rounded-lg border border-input bg-background px-3 py-1 text-xs text-foreground font-mono text-center"
                              placeholder="8-12"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-semibold text-muted-foreground mb-0.5">RPE هدف</label>
                            <input
                              type="number"
                              step="0.5"
                              value={ex.target_rpe}
                              onChange={(e) => updateExerciseField(dIdx, eIdx, 'target_rpe', e.target.value !== '' ? Number(e.target.value) : '')}
                              className="block w-full rounded-lg border border-input bg-background px-3 py-1 text-xs text-foreground font-mono text-center"
                              placeholder="RPE"
                              min="1"
                              max="10"
                            />
                          </div>

                          <div className="sm:col-span-1 text-center">
                            <button
                              type="button"
                              onClick={() => removeExerciseFromDay(dIdx, eIdx)}
                              className="p-1.5 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                              title="حذف این حرکت"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="sm:col-span-12">
                            <input
                              type="text"
                              value={ex.notes}
                              onChange={(e) => updateExerciseField(dIdx, eIdx, 'notes', e.target.value)}
                              className="block w-full rounded-lg border border-input bg-background px-3 py-1.5 text-xs text-foreground"
                              placeholder="یادداشت و توضیح حرکت (اختیاری)"
                            />
                          </div>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() => addExerciseToDay(dIdx)}
                        className="flex items-center gap-1 text-[11px] text-primary hover:underline font-semibold"
                      >
                        <Plus className="w-3 h-3" />
                        <span>افزودن حرکت به {day.day_label}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-border">
                <button
                  type="button"
                  onClick={() => setShowNewWorkoutForm(false)}
                  className="px-4 py-2 text-sm font-medium border border-border bg-background rounded-lg hover:bg-muted text-foreground transition-colors"
                >
                  انصراف
                </button>
                <button
                  type="button"
                  onClick={() => createWorkoutProgramMutation.mutate()}
                  disabled={createWorkoutProgramMutation.isPending}
                  className="px-4 py-2 text-sm font-semibold bg-primary text-primary-foreground rounded-lg hover:opacity-90 disabled:opacity-50 transition-opacity"
                >
                  {createWorkoutProgramMutation.isPending ? 'در حال ایجاد...' : 'ایجاد و فعال‌سازی برنامه'}
                </button>
              </div>
            </div>
          )}

          {/* Archived workout programs */}
          {archivedWorkoutPrograms.length > 0 && (
            <div className="space-y-4">
              <h3 className="font-bold text-base text-foreground flex items-center gap-2">
                <Archive className="w-4 h-4 text-muted-foreground" />
                <span>آرشیو برنامه‌های تمرینی قبلی</span>
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {archivedWorkoutPrograms.map((wp) => (
                  <div key={wp.id} className="bg-card border border-border p-4 rounded-xl flex justify-between items-start gap-4">
                    <div>
                      <h4 className="font-semibold text-sm text-foreground">{wp.title}</h4>
                      <p className="text-[10px] text-muted-foreground mt-1">بازه زمانی: {wp.start_date} تا {wp.end_date}</p>
                      {wp.is_deload && <span className="inline-block text-[9px] bg-amber-500/10 text-amber-500 font-semibold px-2 py-0.5 rounded mt-2">Deload</span>}
                    </div>

                    <div className="text-xs font-semibold text-muted-foreground bg-muted px-2.5 py-1 rounded-md">
                      آرشیو شده
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* NUTRITION TAB */}
      {activeTab === 'nutrition' && (
        <div className="space-y-6">
          {/* Active Nutrition Plan */}
          {npLoading ? (
            <div className="flex justify-center py-12">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : activeNutritionPlan ? (
            <div className="bg-card border border-border rounded-xl shadow-sm p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <span className="text-[10px] bg-emerald-500 text-white font-bold px-2 py-0.5 rounded uppercase tracking-wider">برنامه غذایی فعال</span>
                <h3 className="text-lg font-bold text-foreground mt-1.5">{activeNutritionPlan.title}</h3>
                <p className="text-xs text-muted-foreground mt-0.5">شروع: {activeNutritionPlan.start_date}</p>
                <div className="flex flex-wrap gap-4 mt-3 text-xs font-semibold text-muted-foreground">
                  <span>کالری: {activeNutritionPlan.target_calories} ک‌کالری</span>
                  <span>پروتئین: {activeNutritionPlan.target_protein_g} گرم</span>
                  <span>کربوهیدرات: {activeNutritionPlan.target_carbs_g} گرم</span>
                  <span>چربی: {activeNutritionPlan.target_fat_g} گرم</span>
                </div>
              </div>

              <button
                onClick={() => {
                  if (confirm('آیا مایلید به این برنامه غذایی پایان دهید؟')) {
                    endNutritionPlanMutation.mutate(activeNutritionPlan.id);
                  }
                }}
                className="px-3 py-1.5 bg-destructive text-destructive-foreground hover:opacity-90 rounded-lg text-xs font-semibold transition-opacity"
              >
                پایان دادن به برنامه
              </button>
            </div>
          ) : (
            <div className="text-center py-12 bg-card border border-border rounded-xl">
              <Apple className="mx-auto h-12 w-12 text-muted-foreground mb-3 opacity-50" />
              <p className="text-sm text-muted-foreground">برنامه غذایی فعالی ثبت نشده است.</p>
              {!showNewNutritionForm && (
                <button
                  onClick={() => setShowNewNutritionForm(true)}
                  className="mt-4 flex items-center justify-center gap-2 bg-primary text-primary-foreground hover:opacity-90 px-4 py-2.5 rounded-lg text-xs font-semibold mx-auto transition-opacity"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>ساخت برنامه غذایی جدید</span>
                </button>
              )}
            </div>
          )}

          {/* New Nutrition Plan Form */}
          {showNewNutritionForm && (
            <div className="bg-card border border-border p-6 rounded-xl shadow-sm space-y-6">
              <div className="flex justify-between items-center pb-3 border-b border-border">
                <h3 className="font-bold text-base text-foreground">ایجاد برنامه غذایی جدید</h3>
                <button onClick={() => setShowNewNutritionForm(false)} className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-foreground mb-1">نام/عنوان برنامه غذایی</label>
                  <input
                    type="text"
                    required
                    value={nutritionTitle}
                    onChange={(e) => setNutritionTitle(e.target.value)}
                    className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-ring"
                    placeholder="مثال: پلن حجم ۴۰۰۰ کالری مسابقات"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">کالری هدف (Kcal)</label>
                  <input
                    type="number"
                    required
                    value={nutriCal}
                    onChange={(e) => setNutriCal(e.target.value !== '' ? Number(e.target.value) : '')}
                    className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground font-mono"
                    placeholder="0"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">پروتئین هدف (g)</label>
                  <input
                    type="number"
                    required
                    value={nutriProt}
                    onChange={(e) => setNutriProt(e.target.value !== '' ? Number(e.target.value) : '')}
                    className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground font-mono"
                    placeholder="0"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">کربوهیدرات هدف (g)</label>
                  <input
                    type="number"
                    required
                    value={nutriCarb}
                    onChange={(e) => setNutriCarb(e.target.value !== '' ? Number(e.target.value) : '')}
                    className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground font-mono"
                    placeholder="0"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">چربی هدف (g)</label>
                  <input
                    type="number"
                    required
                    value={nutriFat}
                    onChange={(e) => setNutriFat(e.target.value !== '' ? Number(e.target.value) : '')}
                    className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground font-mono"
                    placeholder="0"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">تاریخ شروع برنامه</label>
                  <input
                    type="date"
                    required
                    value={nutriStart}
                    onChange={(e) => setNutriStart(e.target.value)}
                    className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-ring font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-border">
                <button
                  type="button"
                  onClick={() => setShowNewNutritionForm(false)}
                  className="px-4 py-2 text-sm font-medium border border-border bg-background rounded-lg hover:bg-muted text-foreground transition-colors"
                >
                  انصراف
                </button>
                <button
                  type="button"
                  onClick={() => createNutritionPlanMutation.mutate()}
                  disabled={createNutritionPlanMutation.isPending}
                  className="px-4 py-2 text-sm font-semibold bg-primary text-primary-foreground rounded-lg hover:opacity-90 disabled:opacity-50 transition-opacity"
                >
                  {createNutritionPlanMutation.isPending ? 'در حال ایجاد...' : 'ایجاد و فعال‌سازی پلن'}
                </button>
              </div>
            </div>
          )}

          {/* Archived nutrition plans */}
          {archivedNutritionPlans.length > 0 && (
            <div className="space-y-4">
              <h3 className="font-bold text-base text-foreground flex items-center gap-2">
                <Archive className="w-4 h-4 text-muted-foreground" />
                <span>آرشیو برنامه‌های غذایی قبلی</span>
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {archivedNutritionPlans.map((np) => (
                  <div key={np.id} className="bg-card border border-border p-4 rounded-xl space-y-2">
                    <div className="flex justify-between items-start gap-4">
                      <div>
                        <h4 className="font-semibold text-sm text-foreground">{np.title}</h4>
                        <p className="text-[10px] text-muted-foreground mt-0.5">بازه: {np.start_date} تا {np.end_date}</p>
                      </div>
                      <div className="text-xs font-semibold text-muted-foreground bg-muted px-2.5 py-1 rounded-md">
                        آرشیو
                      </div>
                    </div>
                    <div className="flex gap-4 text-xs font-semibold text-muted-foreground border-t border-border/40 pt-2 font-mono">
                      <span>کالری: {np.target_calories}</span>
                      <span>پروتئین: {np.target_protein_g}g</span>
                      <span>کربوهیدرات: {np.target_carbs_g}g</span>
                      <span>چربی: {np.target_fat_g}g</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
