'use client';

import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/utils/supabase/client';
import { useAuth } from '@/app/providers';
import { 
  Apple, 
  Flame, 
  Droplet, 
  Moon, 
  Plus, 
  CheckCircle, 
  AlertCircle, 
  Check, 
  Sparkles,
  ChevronLeft
} from 'lucide-react';

interface NutritionPlan {
  id: string;
  title: string;
  target_calories: number;
  target_protein_g: number;
  target_carbs_g: number;
  target_fat_g: number;
}

interface NutritionLog {
  id?: string;
  log_date: string;
  followed_plan: boolean | null;
  is_cheat_day: boolean;
  actual_calories: number | '';
  actual_protein_g: number | '';
  actual_carbs_g: number | '';
  actual_fat_g: number | '';
  water_liters: number | '';
  sleep_hours: number | '';
  notes: string;
}

interface SupplementLog {
  id?: string;
  supplement_name: string;
  taken: boolean;
}

export default function NutritionPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const supabase = createClient();
  
  const today = new Date().toISOString().split('T')[0];

  // Supplement Form state
  const [newSupplementName, setNewSupplementName] = useState('');
  
  // Local values state
  const [followedPlan, setFollowedPlan] = useState<boolean | null>(null);
  const [isCheat, setIsCheat] = useState(false);
  const [cal, setCal] = useState<number | ''>('');
  const [prot, setProt] = useState<number | ''>('');
  const [carb, setCarb] = useState<number | ''>('');
  const [fat, setFat] = useState<number | ''>('');
  const [water, setWater] = useState<number | ''>('');
  const [sleep, setSleep] = useState<number | ''>('');
  const [notes, setNotes] = useState('');

  // 1. Fetch Active Nutrition Plan
  const { data: activePlan } = useQuery<NutritionPlan | null>({
    queryKey: ['activeNutritionPlan', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('nutrition_plans')
        .select('*')
        .eq('user_id', user?.id)
        .is('end_date', null)
        .order('start_date', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  // 2. Fetch Today's Nutrition Log
  const { data: todayLog, isLoading: logLoading } = useQuery<NutritionLog | null>({
    queryKey: ['todayNutritionLog', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('nutrition_logs')
        .select('*')
        .eq('user_id', user?.id)
        .eq('log_date', today)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  // Hydrate local states from today's log
  useEffect(() => {
    if (todayLog) {
      setFollowedPlan(todayLog.followed_plan);
      setIsCheat(todayLog.is_cheat_day);
      setCal(todayLog.actual_calories ?? '');
      setProt(todayLog.actual_protein_g ?? '');
      setCarb(todayLog.actual_carbs_g ?? '');
      setFat(todayLog.actual_fat_g ?? '');
      setWater(todayLog.water_liters ?? '');
      setSleep(todayLog.sleep_hours ?? '');
      setNotes(todayLog.notes || '');
    } else {
      setFollowedPlan(null);
      setIsCheat(false);
      setCal('');
      setProt('');
      setCarb('');
      setFat('');
      setWater('');
      setSleep('');
      setNotes('');
    }
  }, [todayLog]);

  // If followed plan changes, pre-fill values with active plan targets
  const handleFollowPlanChange = (value: boolean) => {
    setFollowedPlan(value);
    if (value && activePlan) {
      setCal(activePlan.target_calories);
      setProt(activePlan.target_protein_g);
      setCarb(activePlan.target_carbs_g);
      setFat(activePlan.target_fat_g);
    } else if (!value) {
      setCal('');
      setProt('');
      setCarb('');
      setFat('');
    }
  };

  // 3. Fetch Supplements Checklist
  const defaultSupplements = ['کراتین (Creatine)', 'پروتئین وی (Whey)', 'امگا ۳ (Omega-3)', 'مولتی ویتامین (Multivitamin)'];
  
  const { data: supplementLogs = [], isLoading: suppsLoading } = useQuery<SupplementLog[]>({
    queryKey: ['todaySupplements', user?.id],
    queryFn: async () => {
      // Get what's logged in db
      const { data, error } = await supabase
        .from('supplement_logs')
        .select('*')
        .eq('user_id', user?.id)
        .eq('log_date', today);

      if (error) throw error;
      
      const loggedNames = data ? data.map(d => d.supplement_name) : [];
      
      // Combine defaults with DB entries to present the checklist
      const list: SupplementLog[] = [];
      
      // Add defaults
      defaultSupplements.forEach(name => {
        const logged = data?.find(d => d.supplement_name === name);
        list.push({
          id: logged?.id,
          supplement_name: name,
          taken: logged ? logged.taken : false,
        });
      });

      // Add other logged custom supplements
      data?.forEach(d => {
        if (!defaultSupplements.includes(d.supplement_name)) {
          list.push({
            id: d.id,
            supplement_name: d.supplement_name,
            taken: d.taken,
          });
        }
      });

      return list;
    },
    enabled: !!user?.id,
  });

  // Save Nutrition Log Mutation
  const saveLogMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        followed_plan: followedPlan,
        is_cheat_day: isCheat,
        actual_calories: cal !== '' ? Number(cal) : null,
        actual_protein_g: prot !== '' ? Number(prot) : null,
        actual_carbs_g: carb !== '' ? Number(carb) : null,
        actual_fat_g: fat !== '' ? Number(fat) : null,
        water_liters: water !== '' ? Number(water) : null,
        sleep_hours: sleep !== '' ? Number(sleep) : null,
        notes: notes.trim() || null,
      };

      if (todayLog?.id) {
        // Update
        const { error } = await supabase
          .from('nutrition_logs')
          .update(payload)
          .eq('id', todayLog.id);
        if (error) throw error;
      } else {
        // Insert
        const { error } = await supabase
          .from('nutrition_logs')
          .insert({
            user_id: user?.id,
            log_date: today,
            ...payload
          });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['todayNutritionLog'] });
      alert('گزارش تغذیه امروز ذخیره شد.');
    },
    onError: (err: any) => {
      alert('خطا در ذخیره‌سازی: ' + err.message);
    }
  });

  // Toggle Supplement Mutation
  const toggleSupplementMutation = useMutation({
    mutationFn: async ({ name, currentLog }: { name: string; currentLog?: SupplementLog }) => {
      if (currentLog?.id) {
        // Delete/Toggle off
        const { error } = await supabase
          .from('supplement_logs')
          .delete()
          .eq('id', currentLog.id);
        if (error) throw error;
      } else {
        // Insert/Toggle on
        const { error } = await supabase
          .from('supplement_logs')
          .insert({
            user_id: user?.id,
            log_date: today,
            supplement_name: name,
            taken: true,
          });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['todaySupplements'] });
    },
  });

  // Add Custom Supplement Mutation
  const addSupplementMutation = useMutation({
    mutationFn: async (name: string) => {
      const { error } = await supabase
        .from('supplement_logs')
        .insert({
          user_id: user?.id,
          log_date: today,
          supplement_name: name,
          taken: false, // Default checklist unchecked
        });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['todaySupplements'] });
      setNewSupplementName('');
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
          <Apple className="w-6 h-6 text-primary" />
          <span>تغذیه و مکمل‌ها</span>
        </h2>
        <p className="text-sm text-muted-foreground">
          ثبت لاگ تغذیه، میزان کالری و ماکروها، مصرف آب، خواب و چک‌لیست مکمل‌های روزانه.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Daily Nutrition Log */}
        <div className="lg:col-span-2 space-y-6">
          {/* Active Nutrition Plan Target Display */}
          <div className="bg-card border border-border p-5 rounded-xl shadow-sm">
            <h3 className="font-bold text-sm text-foreground mb-4 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>اهداف برنامه غذایی فعلی</span>
            </h3>

            {activePlan ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-muted/30 border border-border/60 p-4 rounded-lg flex flex-col items-center">
                  <Flame className="w-5 h-5 text-orange-500 mb-1" />
                  <span className="text-[10px] text-muted-foreground font-semibold">کالری هدف</span>
                  <span className="text-lg font-bold font-mono mt-1">{activePlan.target_calories}</span>
                </div>

                <div className="bg-muted/30 border border-border/60 p-4 rounded-lg flex flex-col items-center">
                  <span className="text-xs font-bold text-blue-500 mb-1">P</span>
                  <span className="text-[10px] text-muted-foreground font-semibold">پروتئین (گرم)</span>
                  <span className="text-lg font-bold font-mono mt-1">{activePlan.target_protein_g}g</span>
                </div>

                <div className="bg-muted/30 border border-border/60 p-4 rounded-lg flex flex-col items-center">
                  <span className="text-xs font-bold text-emerald-500 mb-1">C</span>
                  <span className="text-[10px] text-muted-foreground font-semibold">کربوهیدرات (گرم)</span>
                  <span className="text-lg font-bold font-mono mt-1">{activePlan.target_carbs_g}g</span>
                </div>

                <div className="bg-muted/30 border border-border/60 p-4 rounded-lg flex flex-col items-center">
                  <span className="text-xs font-bold text-yellow-500 mb-1">F</span>
                  <span className="text-[10px] text-muted-foreground font-semibold">چربی (گرم)</span>
                  <span className="text-lg font-bold font-mono mt-1">{activePlan.target_fat_g}g</span>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-md bg-amber-500/10 p-3.5 border border-amber-500/20 text-xs text-amber-500">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>برنامه غذایی فعالی برای امروز یافت نشد. لطفاً در بخش برنامه‌ها یک پلن غذایی هدف بسازید.</span>
              </div>
            )}
          </div>

          {/* Daily Form */}
          {logLoading ? (
            <div className="flex justify-center py-12">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : (
            <div className="bg-card border border-border p-6 rounded-xl shadow-sm space-y-6">
              <h3 className="font-bold text-base text-foreground">گزارش دریافت غذایی امروز</h3>

              <div className="space-y-4">
                {/* Followed Plan Option */}
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-2">آیا امروز از برنامه غذایی پیروی کردید؟</label>
                  <div className="grid grid-cols-2 gap-4">
                    <button
                      type="button"
                      onClick={() => handleFollowPlanChange(true)}
                      className={`py-2.5 rounded-lg border text-sm font-medium transition-all ${
                        followedPlan === true
                          ? 'bg-emerald-500 border-emerald-500 text-white shadow-sm'
                          : 'bg-background hover:bg-muted text-foreground border-border'
                      }`}
                    >
                      بله، کاملاً طبق برنامه
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFollowPlanChange(false)}
                      className={`py-2.5 rounded-lg border text-sm font-medium transition-all ${
                        followedPlan === false
                          ? 'bg-destructive/80 border-destructive text-white shadow-sm'
                          : 'bg-background hover:bg-muted text-foreground border-border'
                      }`}
                    >
                      خیر، متفاوت با برنامه
                    </button>
                  </div>
                </div>

                {/* Cheat day toggle */}
                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="checkbox"
                    id="cheat-day"
                    checked={isCheat}
                    onChange={(e) => setIsCheat(e.target.checked)}
                    className="rounded border-input text-primary focus:ring-ring h-4 w-4 bg-background"
                  />
                  <label htmlFor="cheat-day" className="text-xs font-semibold text-foreground select-none">
                    امروز روز تقلب (Cheat Day) بود
                  </label>
                </div>

                {/* Calories & Macros Inputs */}
                <div className="pt-2 border-t border-border/60">
                  <h4 className="text-xs font-bold text-foreground mb-3">مقادیر واقعی دریافتی:</h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-[11px] font-semibold text-muted-foreground mb-1">کالری (Kcal)</label>
                      <input
                        type="number"
                        value={cal}
                        disabled={followedPlan === true}
                        onChange={(e) => setCal(e.target.value !== '' ? Number(e.target.value) : '')}
                        className="block w-full rounded-lg border border-input bg-background disabled:bg-muted px-3 py-2 text-sm text-foreground font-mono"
                        placeholder="0"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-muted-foreground mb-1">پروتئین (g)</label>
                      <input
                        type="number"
                        value={prot}
                        disabled={followedPlan === true}
                        onChange={(e) => setProt(e.target.value !== '' ? Number(e.target.value) : '')}
                        className="block w-full rounded-lg border border-input bg-background disabled:bg-muted px-3 py-2 text-sm text-foreground font-mono"
                        placeholder="0"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-muted-foreground mb-1">کربوهیدرات (g)</label>
                      <input
                        type="number"
                        value={carb}
                        disabled={followedPlan === true}
                        onChange={(e) => setCarb(e.target.value !== '' ? Number(e.target.value) : '')}
                        className="block w-full rounded-lg border border-input bg-background disabled:bg-muted px-3 py-2 text-sm text-foreground font-mono"
                        placeholder="0"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-muted-foreground mb-1">چربی (g)</label>
                      <input
                        type="number"
                        value={fat}
                        disabled={followedPlan === true}
                        onChange={(e) => setFat(e.target.value !== '' ? Number(e.target.value) : '')}
                        className="block w-full rounded-lg border border-input bg-background disabled:bg-muted px-3 py-2 text-sm text-foreground font-mono"
                        placeholder="0"
                      />
                    </div>
                  </div>
                </div>

                {/* Water & Sleep */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-foreground mb-1">
                      <Droplet className="w-3.5 h-3.5 text-blue-500" />
                      <span>میزان مصرف آب (لیتر)</span>
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={water}
                      onChange={(e) => setWater(e.target.value !== '' ? Number(e.target.value) : '')}
                      className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground font-mono"
                      placeholder="مثال: 3"
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-foreground mb-1">
                      <Moon className="w-3.5 h-3.5 text-indigo-500" />
                      <span>میزان خواب شبانه (ساعت)</span>
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={sleep}
                      onChange={(e) => setSleep(e.target.value !== '' ? Number(e.target.value) : '')}
                      className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground font-mono"
                      placeholder="مثال: 7.5"
                    />
                  </div>
                </div>

                {/* Notes */}
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">توضیحات / یادداشت</label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring h-20 resize-none"
                    placeholder="مثال: وعده قبل تمرین کمی دیر شد..."
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-border flex justify-end">
                <button
                  type="button"
                  onClick={() => saveLogMutation.mutate()}
                  disabled={saveLogMutation.isPending}
                  className="px-6 py-2.5 text-sm font-semibold bg-primary text-primary-foreground rounded-lg hover:opacity-90 disabled:opacity-50 transition-opacity"
                >
                  {saveLogMutation.isPending ? 'در حال ذخیره...' : 'ذخیره لاگ تغذیه'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Col: Supplements Checklist */}
        <div>
          <div className="bg-card border border-border p-6 rounded-xl shadow-sm space-y-6">
            <div>
              <h3 className="font-bold text-base text-foreground">چک‌لیست مکمل‌ها</h3>
              <p className="text-xs text-muted-foreground mt-1">تیک مکمل‌های مصرفی امروز خود را بزنید.</p>
            </div>

            {suppsLoading ? (
              <div className="flex justify-center py-6">
                <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : (
              <div className="space-y-3">
                {supplementLogs.map((supp, index) => (
                  <div
                    key={index}
                    onClick={() => toggleSupplementMutation.mutate({ name: supp.supplement_name, currentLog: supp })}
                    className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer select-none transition-all ${
                      supp.taken
                        ? 'bg-primary/5 border-primary/20 text-foreground font-semibold'
                        : 'bg-background hover:bg-muted text-muted-foreground border-border'
                    }`}
                  >
                    <span className="text-sm">{supp.supplement_name}</span>
                    <div
                      className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all ${
                        supp.taken
                          ? 'bg-primary border-primary text-primary-foreground'
                          : 'border-input bg-background'
                      }`}
                    >
                      {supp.taken && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Add Custom Supplement form */}
            <div className="pt-4 border-t border-border">
              <label className="block text-xs font-semibold text-foreground mb-1">افزودن مکمل جدید امروز</label>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (newSupplementName.trim()) {
                    addSupplementMutation.mutate(newSupplementName.trim());
                  }
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={newSupplementName}
                  onChange={(e) => setNewSupplementName(e.target.value)}
                  className="block flex-1 rounded-lg border border-input bg-background px-3 py-1.5 text-xs text-foreground focus:border-ring focus:outline-none"
                  placeholder="نام مکمل..."
                />
                <button
                  type="submit"
                  disabled={addSupplementMutation.isPending}
                  className="p-2 rounded-lg bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-50 transition-opacity"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
