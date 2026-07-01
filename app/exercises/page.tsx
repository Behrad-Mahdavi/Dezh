'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/utils/supabase/client';
import { Search, Plus, Dumbbell, PlayCircle, AlertCircle } from 'lucide-react';
import { useAuth } from '@/app/providers';

interface Exercise {
  id: string;
  name: string;
  muscle_group: string | null;
  equipment: string | null;
  video_url: string | null;
  created_by: string | null;
}

export default function ExercisesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const supabase = createClient();

  // Component states
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  
  // Form states
  const [newName, setNewName] = useState('');
  const [newMuscle, setNewMuscle] = useState('');
  const [newEquipment, setNewEquipment] = useState('');
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [addError, setAddError] = useState<string | null>(null);

  // Fetch exercises query
  const { data: exercises = [], isLoading, error } = useQuery<Exercise[]>({
    queryKey: ['exercises'],
    queryFn: async () => {
      const { data, error: fetchErr } = await supabase
        .from('exercises')
        .select('*')
        .order('name', { ascending: true });

      if (fetchErr) throw fetchErr;
      return data || [];
    },
  });

  // Add exercise mutation
  const addMutation = useMutation({
    mutationFn: async (newExercise: Omit<Exercise, 'id' | 'created_by'>) => {
      const { data, error: insertErr } = await supabase
        .from('exercises')
        .insert({
          name: newExercise.name.trim(),
          muscle_group: newExercise.muscle_group || null,
          equipment: newExercise.equipment || null,
          video_url: newExercise.video_url || null,
          created_by: user?.id,
        })
        .select()
        .single();

      if (insertErr) throw insertErr;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['exercises'] });
      setShowAddModal(false);
      resetForm();
    },
    onError: (err: any) => {
      if (err.code === '23505') {
        setAddError('حرکتی با این نام از قبل در سیستم ثبت شده است.');
      } else {
        setAddError(err.message || 'خطایی در ثبت حرکت رخ داد.');
      }
    },
  });

  const resetForm = () => {
    setNewName('');
    setNewMuscle('');
    setNewEquipment('');
    setNewVideoUrl('');
    setAddError(null);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setAddError('نام حرکت الزامی است.');
      return;
    }
    addMutation.mutate({
      name: newName,
      muscle_group: newMuscle,
      equipment: newEquipment,
      video_url: newVideoUrl,
    });
  };

  // Filter exercises by search input
  const filteredExercises = exercises.filter((ex) =>
    ex.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (ex.muscle_group && ex.muscle_group.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const muscleGroups = ['سینه', 'پشت', 'پا', 'سرشانه', 'جلو بازو', 'پشت بازو', 'شکم', 'کاردیک/هوازی', 'سایر'];
  const equipments = ['هالتر', 'دمبل', 'دستگاه', 'سیم‌کش', 'وزن بدن', 'کش ورزشی', 'سایر'];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">کتابخانه حرکات</h2>
          <p className="text-sm text-muted-foreground">
            لیست حرکات ورزشی مشترک. برای جلوگیری از دوباره‌کاری، لطفاً قبل از اضافه کردن حرکت جدید، نام آن را سرچ کنید.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center justify-center gap-2 bg-primary text-primary-foreground hover:opacity-90 px-4 py-2.5 rounded-lg text-sm font-semibold transition-opacity"
        >
          <Plus className="w-4 h-4" />
          <span>افزودن حرکت جدید</span>
        </button>
      </div>

      {/* Search Filter */}
      <div className="relative">
        <Search className="absolute right-3 top-3 w-5 h-5 text-muted-foreground" />
        <input
          type="text"
          placeholder="سرچ نام حرکت یا گروه عضلانی... (مثال: پرس سینه)"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="block w-full rounded-lg border border-input bg-card pr-10 pl-3 py-2.5 text-sm text-foreground placeholder-muted-foreground focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
        />
      </div>

      {/* Main Exercises List */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : error ? (
        <div className="rounded-lg bg-destructive/10 p-4 border border-destructive/20 text-sm text-destructive text-center font-medium">
          خطا در دریافت لیست حرکات: {(error as any).message}
        </div>
      ) : filteredExercises.length === 0 ? (
        <div className="text-center py-12 bg-card border border-border rounded-xl">
          <Dumbbell className="mx-auto h-12 w-12 text-muted-foreground mb-3 opacity-50" />
          <p className="text-sm text-muted-foreground">حرکتی یافت نشد.</p>
          {searchTerm && (
            <button
              onClick={() => {
                setNewName(searchTerm);
                setShowAddModal(true);
              }}
              className="mt-3 text-xs text-primary font-semibold hover:underline"
            >
              ایجاد حرکت «{searchTerm}» در کتابخانه
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredExercises.map((exercise) => (
            <div
              key={exercise.id}
              className="bg-card border border-border p-5 rounded-xl flex flex-col justify-between hover:border-muted-foreground/30 transition-colors"
            >
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Dumbbell className="w-4 h-4 text-muted-foreground" />
                  <h3 className="font-semibold text-base text-foreground leading-tight">{exercise.name}</h3>
                </div>
                <div className="flex flex-wrap gap-2 mt-3">
                  {exercise.muscle_group && (
                    <span className="text-[11px] font-medium bg-secondary text-secondary-foreground px-2 py-0.5 rounded-full">
                      {exercise.muscle_group}
                    </span>
                  )}
                  {exercise.equipment && (
                    <span className="text-[11px] font-medium bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                      {exercise.equipment}
                    </span>
                  )}
                </div>
              </div>

              {exercise.video_url && (
                <div className="mt-4 pt-3 border-t border-border flex justify-end">
                  <a
                    href={exercise.video_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <PlayCircle className="w-4 h-4" />
                    <span>مشاهده ویدیو آموزش</span>
                  </a>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add Exercise Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-border w-full max-w-md rounded-xl shadow-lg p-6 animate-in fade-in zoom-in-95 duration-150">
            <h3 className="text-lg font-bold text-foreground mb-2">افزودن حرکت جدید به کتابخانه</h3>
            <p className="text-xs text-muted-foreground mb-4">
              دقت کنید حرکتی که ایجاد می‌کنید برای تمامی اعضا قابل دیدن خواهد بود.
            </p>

            {addError && (
              <div className="mb-4 flex items-center gap-2 rounded-md bg-destructive/10 p-3 border border-destructive/20 text-xs text-destructive">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{addError}</span>
              </div>
            )}

            <form onSubmit={handleAddSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">نام حرکت</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                  placeholder="مثال: پرس بالا سینه هالتر"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">گروه عضلانی</label>
                <select
                  value={newMuscle}
                  onChange={(e) => setNewMuscle(e.target.value)}
                  className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  <option value="">انتخاب گروه عضلانی (اختیاری)</option>
                  {muscleGroups.map((group) => (
                    <option key={group} value={group}>{group}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">تجهیزات</label>
                <select
                  value={newEquipment}
                  onChange={(e) => setNewEquipment(e.target.value)}
                  className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  <option value="">انتخاب تجهیزات (اختیاری)</option>
                  {equipments.map((eq) => (
                    <option key={eq} value={eq}>{eq}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">لینک ویدیو آموزشی</label>
                <input
                  type="url"
                  value={newVideoUrl}
                  onChange={(e) => setNewVideoUrl(e.target.value)}
                  className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                  placeholder="https://example.com/video"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-border">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    resetForm();
                  }}
                  className="px-4 py-2 text-sm font-medium border border-border bg-background rounded-lg hover:bg-muted text-foreground transition-colors"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={addMutation.isPending}
                  className="px-4 py-2 text-sm font-semibold bg-primary text-primary-foreground rounded-lg hover:opacity-90 disabled:opacity-50 transition-opacity"
                >
                  {addMutation.isPending ? 'در حال ثبت...' : 'ثبت حرکت'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
