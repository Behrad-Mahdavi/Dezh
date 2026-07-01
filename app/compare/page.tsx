'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/utils/supabase/client';
import { Users, Award, Shield, CheckCircle, BarChart2 } from 'lucide-react';

interface Profile {
  id: string;
  full_name: string | null;
  role: 'member' | 'coach';
}

interface Exercise {
  id: string;
  name: string;
}

interface PRRecord {
  user_id: string;
  exercise_id: string;
  max_weight: number;
  reps: number;
}

const EMPTY_ARRAY: any[] = [];

export default function ComparePage() {
  const supabase = createClient();

  // Selected exercises to compare (defaults to Squat, Bench Press, Deadlift, OHP)
  const [selectedExerciseIds, setSelectedExerciseIds] = useState<string[]>([]);

  // 1. Fetch all profiles
  const { data: profiles = EMPTY_ARRAY, isLoading: profilesLoading } = useQuery<Profile[]>({
    queryKey: ['compareProfiles'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, role')
        .order('full_name', { ascending: true });
      if (error) throw error;
      return data || [];
    },
  });

  // 2. Fetch all exercises
  const { data: exercises = EMPTY_ARRAY, isLoading: exercisesLoading } = useQuery<Exercise[]>({
    queryKey: ['compareExercises'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('exercises')
        .select('id, name')
        .order('name', { ascending: true });
      if (error) throw error;
      return data || [];
    },
  });

  // Auto-select first few exercises (e.g. Squat, Bench, Deadlift) if not set
  React.useEffect(() => {
    if (exercises.length > 0 && selectedExerciseIds.length === 0) {
      // Look for Squat, Bench Press, Deadlift in names
      const defaultTargets = ['پرس سینه', 'اسکوات', 'ددلیفت', 'سرشانه'];
      const matched = exercises
        .filter(ex => defaultTargets.some(t => ex.name.includes(t)))
        .map(ex => ex.id);

      if (matched.length > 0) {
        setSelectedExerciseIds(matched.slice(0, 4));
      } else {
        // Fallback to first 3 exercises
        setSelectedExerciseIds(exercises.slice(0, 3).map(e => e.id));
      }
    }
  }, [exercises, selectedExerciseIds]);

  // 3. Fetch PRs for all users on selected exercises
  const { data: prRecords = [], isLoading: prsLoading } = useQuery<PRRecord[]>({
    queryKey: ['comparePRs', selectedExerciseIds],
    queryFn: async () => {
      if (selectedExerciseIds.length === 0) return [];

      // We query all workout log sets of selected exercises
      const { data, error } = await supabase
        .from('workout_log_sets')
        .select('weight, reps, exercise_id, workout_logs(user_id)')
        .in('exercise_id', selectedExerciseIds);

      if (error) throw error;
      if (!data) return [];

      // Calculate max weight for each user and exercise
      const prsMap: Record<string, PRRecord> = {};

      data.forEach((row: any) => {
        const userId = row.workout_logs?.user_id;
        const exId = row.exercise_id;
        const weight = Number(row.weight);
        const reps = Number(row.reps);

        if (!userId) return;

        const key = `${userId}-${exId}`;
        const existing = prsMap[key];

        if (!existing || weight > existing.max_weight) {
          prsMap[key] = {
            user_id: userId,
            exercise_id: exId,
            max_weight: weight,
            reps: reps
          };
        }
      });

      return Object.values(prsMap);
    },
    enabled: selectedExerciseIds.length > 0,
  });

  const handleExerciseToggle = (id: string) => {
    setSelectedExerciseIds(prev => 
      prev.includes(id)
        ? prev.filter(item => item !== id)
        : [...prev, id]
    );
  };

  const getPR = (userId: string, exerciseId: string) => {
    const record = prRecords.find(r => r.user_id === userId && r.exercise_id === exerciseId);
    return record ? `${record.max_weight} ک‌گ (${record.reps} تکرار)` : '—';
  };

  const isLoading = profilesLoading || exercisesLoading || prsLoading;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
          <Users className="w-6 h-6 text-primary" />
          <span>هم‌تمرینی‌ها</span>
        </h2>
        <p className="text-sm text-muted-foreground">
          مقایسه رکوردهای اصلی به صورت کاملا ساده و خنثی. بدون سیستم رتبه‌بندی یا گیمیفیکیشن.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left Col: Exercise filters */}
        <div className="bg-card border border-border p-5 rounded-xl shadow-sm space-y-4">
          <h3 className="font-bold text-sm text-foreground">انتخاب حرکات جهت مقایسه</h3>
          
          <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
            {exercises.map((exercise) => {
              const isChecked = selectedExerciseIds.includes(exercise.id);
              return (
                <div
                  key={exercise.id}
                  onClick={() => handleExerciseToggle(exercise.id)}
                  className={`flex items-center gap-2.5 p-2 rounded-lg border cursor-pointer select-none text-xs font-semibold transition-all ${
                    isChecked
                      ? 'bg-primary/5 border-primary/20 text-foreground'
                      : 'bg-background hover:bg-muted text-muted-foreground border-border'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded border flex items-center justify-center transition-all ${
                      isChecked ? 'bg-primary border-primary text-primary-foreground' : 'border-input bg-background'
                    }`}
                  >
                    {isChecked && <CheckCircle className="w-3 h-3" />}
                  </div>
                  <span>{exercise.name}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right 3 Cols: Lead table */}
        <div className="lg:col-span-3 bg-card border border-border rounded-xl shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="flex justify-center py-16">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : selectedExerciseIds.length === 0 ? (
            <div className="text-center py-16">
              <BarChart2 className="mx-auto h-12 w-12 text-muted-foreground mb-3 opacity-50" />
              <p className="text-sm text-muted-foreground">حداقل یک حرکت را برای مقایسه انتخاب کنید.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead>
                  <tr className="border-b border-border text-muted-foreground text-xs font-bold bg-muted/20">
                    <th className="px-6 py-4">نام هم‌تمرینی</th>
                    {selectedExerciseIds.map(id => {
                      const ex = exercises.find(e => e.id === id);
                      return (
                        <th key={id} className="px-6 py-4 text-center">
                          {ex ? ex.name : 'حرکت ناشناخته'}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {profiles.map((profileRow) => (
                    <tr key={profileRow.id} className="hover:bg-muted/10">
                      <td className="px-6 py-4 font-bold text-foreground">
                        {profileRow.full_name || 'کاربر بدون نام'}
                        {profileRow.role === 'coach' && (
                          <span className="mr-2 text-[9px] bg-primary/10 text-primary px-1.5 py-0.5 rounded">
                            مربی
                          </span>
                        )}
                      </td>
                      {selectedExerciseIds.map(exId => (
                        <td key={exId} className="px-6 py-4 text-center font-mono text-xs font-semibold text-muted-foreground">
                          {getPR(profileRow.id, exId)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
