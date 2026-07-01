'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/utils/supabase/client';
import { useAuth } from '@/app/providers';
import { 
  BarChart, 
  Bar, 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Legend,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { 
  BarChart2, 
  TrendingUp, 
  Activity, 
  Apple, 
  Camera, 
  Scale, 
  Dumbbell, 
  ChevronRight,
  Sparkles,
  Calendar
} from 'lucide-react';

const COLORS = ['#10b981', '#ef4444', '#6366f1'];

export default function AnalyticsPage() {
  const { user } = useAuth();
  const supabase = createClient();

  // Tab controls
  const [subTab, setSubTab] = useState<'training' | 'nutrition'>('training');

  // Selected exercise for training trend
  const [selectedExId, setSelectedExId] = useState<string>('');
  
  // Date filters (days)
  const [timeRange, setTimeRange] = useState<number>(30); // 30, 90, 180 days

  // Photos comparison dates
  const [photoAngle, setPhotoAngle] = useState<'front' | 'side' | 'back'>('front');
  const [photoLeftId, setPhotoLeftId] = useState<string>('');
  const [photoRightId, setPhotoRightId] = useState<string>('');

  // 1. Fetch Exercises Library
  const { data: exercises = [] } = useQuery({
    queryKey: ['analyticsExercises'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('exercises')
        .select('id, name, muscle_group')
        .order('name', { ascending: true });
      if (error) throw error;
      return data || [];
    },
  });

  // Auto-select first exercise
  React.useEffect(() => {
    if (exercises.length > 0 && !selectedExId) {
      setSelectedExId(exercises[0].id);
    }
  }, [exercises, selectedExId]);

  // 2. Fetch Selected Exercise log sets
  const { data: exerciseLogs = [] } = useQuery({
    queryKey: ['exerciseTrendData', selectedExId, timeRange],
    queryFn: async () => {
      if (!selectedExId) return [];

      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - timeRange);
      const cutoffStr = cutoffDate.toISOString().split('T')[0];

      const { data, error } = await supabase
        .from('workout_log_sets')
        .select('*, workout_logs(*)')
        .eq('exercise_id', selectedExId)
        .eq('workout_logs.user_id', user?.id)
        .gte('workout_logs.log_date', cutoffStr);

      if (error) throw error;
      if (!data) return [];

      // Group sets by date
      const dataByDate: Record<string, any[]> = {};
      data.forEach((row: any) => {
        const date = row.workout_logs?.log_date;
        if (!date) return;
        if (!dataByDate[date]) dataByDate[date] = [];
        dataByDate[date].push(row);
      });

      // Map to chart items
      return Object.entries(dataByDate)
        .map(([date, sets]) => {
          // Volume = sum(weight * reps)
          const volume = sets.reduce((sum, s) => sum + (Number(s.weight) * Number(s.reps)), 0);

          // Epley e1RM formula: max of W * (1 + R/30)
          const e1RMs = sets.map(s => {
            const w = Number(s.weight);
            const r = Number(s.reps);
            return r === 1 ? w : w * (1 + r / 30);
          });
          const e1RM = Math.round(Math.max(...e1RMs));

          // Avg RPE
          const validRPEs = sets.filter(s => s.rpe !== null).map(s => Number(s.rpe));
          const avgRPE = validRPEs.length > 0 
            ? Math.round((validRPEs.reduce((sum, val) => sum + val, 0) / validRPEs.length) * 10) / 10
            : null;

          return {
            date,
            volume,
            e1RM,
            avgRPE: avgRPE || 0,
          };
        })
        .sort((a, b) => a.date.localeCompare(b.date));
    },
    enabled: !!selectedExId && !!user?.id,
  });

  // 3. Fetch Workout Log Dates for Heatmap
  const { data: logDates = [] } = useQuery<string[]>({
    queryKey: ['heatmapLogs', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('workout_logs')
        .select('log_date')
        .eq('user_id', user?.id)
        .order('log_date', { ascending: false });

      if (error) throw error;
      return data ? data.map(d => d.log_date) : [];
    },
    enabled: !!user?.id,
  });

  // 4. Fetch Body Measurements
  const { data: measurements = [] } = useQuery({
    queryKey: ['measurementsData', user?.id, timeRange],
    queryFn: async () => {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - timeRange);
      const cutoffStr = cutoffDate.toISOString().split('T')[0];

      const { data, error } = await supabase
        .from('body_measurements')
        .select('*')
        .eq('user_id', user?.id)
        .gte('measured_at', cutoffStr)
        .order('measured_at', { ascending: true });

      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id,
  });

  // Generate 7-day moving average weight trend
  const weightTrendData = React.useMemo(() => {
    if (measurements.length === 0) return [];
    
    return measurements.map((m, idx) => {
      // Calculate 7-day moving average
      // Gather last measurements within previous indices
      let sum = 0;
      let count = 0;
      for (let i = Math.max(0, idx - 6); i <= idx; i++) {
        if (measurements[i].weight_kg) {
          sum += Number(measurements[i].weight_kg);
          count++;
        }
      }
      const movingAvg = count > 0 ? Math.round((sum / count) * 10) / 10 : null;

      return {
        date: m.measured_at,
        weight: m.weight_kg,
        movingAverage: movingAvg,
      };
    });
  }, [measurements]);

  // 5. Fetch Nutrition Intake
  const { data: nutritionLogs = [] } = useQuery({
    queryKey: ['nutritionAnalyticsLogs', user?.id, timeRange],
    queryFn: async () => {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - timeRange);
      const cutoffStr = cutoffDate.toISOString().split('T')[0];

      const { data, error } = await supabase
        .from('nutrition_logs')
        .select('*')
        .eq('user_id', user?.id)
        .gte('log_date', cutoffStr)
        .order('log_date', { ascending: true });

      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id,
  });

  // Active plan for calorie/protein target comparison
  const { data: activeNutritionPlan } = useQuery({
    queryKey: ['analyticsActivePlan', user?.id],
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

  const nutritionTrendData = React.useMemo(() => {
    return nutritionLogs.map(log => ({
      date: log.log_date,
      calories: log.actual_calories || 0,
      protein: log.actual_protein_g || 0,
      targetCalories: activeNutritionPlan?.target_calories || 2500,
      targetProtein: activeNutritionPlan?.target_protein_g || 150,
    }));
  }, [nutritionLogs, activeNutritionPlan]);

  // Calculate Adherence rate
  const adherencePieData = React.useMemo(() => {
    if (nutritionLogs.length === 0) return [];
    
    let followed = 0;
    let cheat = 0;
    let other = 0;

    nutritionLogs.forEach(log => {
      if (log.is_cheat_day) {
        cheat++;
      } else if (log.followed_plan) {
        followed++;
      } else {
        other++;
      }
    });

    return [
      { name: 'پیروی از برنامه', value: followed },
      { name: 'روز تقلب (Cheat)', value: cheat },
      { name: 'سایر روزها', value: other },
    ];
  }, [nutritionLogs]);

  // 6. Fetch Progress Photos list
  const { data: progressPhotos = [] } = useQuery({
    queryKey: ['progressPhotosList', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('progress_photos')
        .select('*')
        .eq('user_id', user?.id)
        .order('taken_at', { ascending: false });

      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id,
  });

  // Auto-select comparison photos
  React.useEffect(() => {
    const matchedPhotos = progressPhotos.filter(p => p.angle === photoAngle);
    if (matchedPhotos.length >= 2) {
      setPhotoLeftId(matchedPhotos[matchedPhotos.length - 1].id); // oldest
      setPhotoRightId(matchedPhotos[0].id); // newest
    } else if (matchedPhotos.length === 1) {
      setPhotoLeftId(matchedPhotos[0].id);
      setPhotoRightId('');
    } else {
      setPhotoLeftId('');
      setPhotoRightId('');
    }
  }, [progressPhotos, photoAngle]);

  const leftPhoto = progressPhotos.find(p => p.id === photoLeftId);
  const rightPhoto = progressPhotos.find(p => p.id === photoRightId);

  // Generate simple Calendar Heatmap representation
  // Group dates of the last 6 months
  const calendarHeatmapMonths = React.useMemo(() => {
    const months: { name: string; days: { date: string; logged: boolean }[] }[] = [];
    const dateObj = new Date();

    // Generate last 6 months
    for (let i = 5; i >= 0; i--) {
      const mDate = new Date(dateObj.getFullYear(), dateObj.getMonth() - i, 1);
      const mName = mDate.toLocaleDateString('fa-IR', { month: 'long', year: 'numeric' });
      
      // Find days of this month
      const days: { date: string; logged: boolean }[] = [];
      const totalDays = new Date(mDate.getFullYear(), mDate.getMonth() + 1, 0).getDate();

      for (let day = 1; day <= totalDays; day++) {
        const fullDate = `${mDate.getFullYear()}-${(mDate.getMonth() + 1).toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
        days.push({
          date: fullDate,
          logged: logDates.includes(fullDate),
        });
      }

      months.push({ name: mName, days });
    }

    return months;
  }, [logDates]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card border border-border p-5 rounded-xl">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <BarChart2 className="w-6 h-6 text-primary" />
            <span>تحلیل‌ها و نمودارها</span>
          </h2>
          <p className="text-sm text-muted-foreground">روند حجم و رکوردهای تمرینی، نمودارهای کالری و تغذیه و مقایسه عکس‌های پیشرفت.</p>
        </div>

        {/* Global Days Cutoff Filter */}
        <div className="flex items-center gap-2 bg-background border border-border px-3 py-1.5 rounded-lg text-xs font-semibold">
          <span className="text-muted-foreground">نمایش بازه:</span>
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(Number(e.target.value))}
            className="bg-transparent border-none text-foreground focus:outline-none cursor-pointer"
          >
            <option value={30}>۳۰ روز اخیر</option>
            <option value={90}>۳ ماه اخیر</option>
            <option value={180}>۶ ماه اخیر</option>
          </select>
        </div>
      </div>

      {/* Tab Controls */}
      <div className="flex border-b border-border">
        <button
          onClick={() => setSubTab('training')}
          className={`flex items-center gap-2 pb-3 px-6 text-sm font-semibold border-b-2 transition-all ${
            subTab === 'training'
              ? 'border-primary text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Dumbbell className="w-4 h-4" />
          <span>آنالیز تمرینی</span>
        </button>
        <button
          onClick={() => setSubTab('nutrition')}
          className={`flex items-center gap-2 pb-3 px-6 text-sm font-semibold border-b-2 transition-all ${
            subTab === 'nutrition'
              ? 'border-primary text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Apple className="w-4 h-4" />
          <span>آنالیز تغذیه و فیزیک</span>
        </button>
      </div>

      {/* TRAINING SUB-TAB */}
      {subTab === 'training' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Workout selector */}
          <div className="bg-card border border-border p-5 rounded-xl shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex-1 max-w-sm">
              <label className="block text-xs font-semibold text-muted-foreground mb-1.5">انتخاب حرکت جهت مشاهده نمودار روند:</label>
              <select
                value={selectedExId}
                onChange={(e) => setSelectedExId(e.target.value)}
                className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none"
              >
                {exercises.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name} {ex.muscle_group ? `(${ex.muscle_group})` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Performance Stats Overlay */}
            {exerciseLogs.length > 0 && (
              <div className="flex gap-6 text-xs text-muted-foreground border-r border-border pr-6 font-mono">
                <div>
                  <span className="block font-semibold">بیشترین حجم ثبت‌شده:</span>
                  <span className="block text-base font-bold text-foreground mt-0.5">
                    {Math.max(...exerciseLogs.map(l => l.volume))} ک‌گ
                  </span>
                </div>
                <div>
                  <span className="block font-semibold">تخمین 1RM نهایی (PR):</span>
                  <span className="block text-base font-bold text-foreground mt-0.5">
                    {Math.max(...exerciseLogs.map(l => l.e1RM))} ک‌گ
                  </span>
                </div>
              </div>
            )}
          </div>

          {exerciseLogs.length === 0 ? (
            <div className="text-center py-16 bg-card border border-border rounded-xl">
              <Activity className="mx-auto h-12 w-12 text-muted-foreground mb-3 opacity-50 animate-pulse" />
              <p className="text-sm text-muted-foreground">داده‌ای برای این حرکت در بازه زمانی انتخابی ثبت نشده است.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Chart 1: Volume Trend */}
              <div className="bg-card border border-border p-5 rounded-xl shadow-sm">
                <h3 className="font-bold text-sm text-foreground mb-4">روند حجم تمرین در طول زمان (Volume = Weight × Reps × Sets)</h3>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={exerciseLogs}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                      <XAxis dataKey="date" stroke="var(--muted-foreground)" fontSize={10} />
                      <YAxis stroke="var(--muted-foreground)" fontSize={10} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                        labelStyle={{ color: 'var(--foreground)' }}
                      />
                      <Line type="monotone" dataKey="volume" stroke="#6366f1" strokeWidth={2} dot={{ r: 3 }} name="حجم کل (ک‌گ)" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Chart 2: e1RM Trend */}
              <div className="bg-card border border-border p-5 rounded-xl shadow-sm">
                <h3 className="font-bold text-sm text-foreground mb-4">روند e1RM (تخمین یک تکرار بیشینه با فرمول Epley)</h3>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={exerciseLogs}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                      <XAxis dataKey="date" stroke="var(--muted-foreground)" fontSize={10} />
                      <YAxis stroke="var(--muted-foreground)" fontSize={10} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                        labelStyle={{ color: 'var(--foreground)' }}
                      />
                      <Line type="monotone" dataKey="e1RM" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} name="تخمین 1RM (ک‌گ)" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {/* Calendar Heatmap */}
          <div className="bg-card border border-border p-6 rounded-xl shadow-sm space-y-4">
            <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
              <Calendar className="w-4 h-4 text-muted-foreground" />
              <span>هیت‌مپ تقویمی روزهای تمرین‌شده (۶ ماه اخیر)</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
              {calendarHeatmapMonths.map((month, mIdx) => (
                <div key={mIdx} className="space-y-2 border border-border/40 p-4 rounded-lg bg-muted/5">
                  <span className="text-xs font-bold text-foreground block border-b border-border/40 pb-1.5">{month.name}</span>
                  <div className="grid grid-cols-7 gap-1">
                    {month.days.map((day, dIdx) => (
                      <div
                        key={dIdx}
                        title={day.date}
                        className={`aspect-square rounded-[3px] border transition-colors ${
                          day.logged
                            ? 'bg-primary border-primary text-primary-foreground'
                            : 'bg-background border-border/40 hover:bg-muted'
                        }`}
                      ></div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* NUTRITION SUB-TAB */}
      {subTab === 'nutrition' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Chart 1: Weight & Moving Average */}
            <div className="bg-card border border-border p-5 rounded-xl shadow-sm">
              <h3 className="font-bold text-sm text-foreground mb-4">تغییرات وزن بدن به همراه میانگین متحرک ۷ روزه</h3>
              {weightTrendData.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-72 text-muted-foreground">
                  <Scale className="w-10 h-10 opacity-40 mb-2 animate-bounce" />
                  <span className="text-xs">هیچ اندازه‌گیری وزنی ثبت نشده است.</span>
                </div>
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={weightTrendData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                      <XAxis dataKey="date" stroke="var(--muted-foreground)" fontSize={10} />
                      <YAxis stroke="var(--muted-foreground)" fontSize={10} domain={['dataMin - 2', 'dataMax + 2']} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                        labelStyle={{ color: 'var(--foreground)' }}
                      />
                      <Legend />
                      <Line type="monotone" dataKey="weight" stroke="#71717a" strokeWidth={1} dot={{ r: 2 }} name="وزن واقعی (ک‌گ)" />
                      <Line type="monotone" dataKey="movingAverage" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} name="میانگین ۷ روزه (ک‌گ)" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Chart 2: Daily Calories vs Target */}
            <div className="bg-card border border-border p-5 rounded-xl shadow-sm">
              <h3 className="font-bold text-sm text-foreground mb-4">میزان دریافت کالری واقعی روزانه در مقابل هدف</h3>
              {nutritionTrendData.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-72 text-muted-foreground">
                  <Apple className="w-10 h-10 opacity-40 mb-2 animate-pulse" />
                  <span className="text-xs">هیچ لاگ تغذیه‌ای ثبت نشده است.</span>
                </div>
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={nutritionTrendData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                      <XAxis dataKey="date" stroke="var(--muted-foreground)" fontSize={10} />
                      <YAxis stroke="var(--muted-foreground)" fontSize={10} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                        labelStyle={{ color: 'var(--foreground)' }}
                      />
                      <Legend />
                      <Bar dataKey="calories" fill="#3b82f6" name="کالری دریافتی (Kcal)" radius={[4, 4, 0, 0]} />
                      <Line type="monotone" dataKey="targetCalories" stroke="#ef4444" strokeWidth={2} dot={false} name="کالری هدف" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Chart 3: Adherence Pie */}
            {nutritionLogs.length > 0 && (
              <div className="bg-card border border-border p-5 rounded-xl shadow-sm flex flex-col md:flex-row items-center gap-6">
                <div className="flex-1 space-y-2 text-right">
                  <h3 className="font-bold text-sm text-foreground">درصد پیروی از برنامه غذایی</h3>
                  <p className="text-xs text-muted-foreground">
                    تعداد روزهایی که دقیقا طبق کالری و ماکروی هدف پیش رفته‌اید.
                  </p>
                </div>

                <div className="w-48 h-48 mx-auto flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={adherencePieData}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={70}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {adherencePieData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Chart 4: Body measurements trends */}
            <div className="bg-card border border-border p-5 rounded-xl shadow-sm">
              <h3 className="font-bold text-sm text-foreground mb-4">روند اندازه‌گیری اعضای بدن (کمر، بازو و ران)</h3>
              {measurements.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-72 text-muted-foreground">
                  <Activity className="w-10 h-10 opacity-40 mb-2" />
                  <span className="text-xs">هیچ سایز بدنی ثبت نشده است.</span>
                </div>
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={measurements}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                      <XAxis dataKey="measured_at" stroke="var(--muted-foreground)" fontSize={10} />
                      <YAxis stroke="var(--muted-foreground)" fontSize={10} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                        labelStyle={{ color: 'var(--foreground)' }}
                      />
                      <Legend />
                      <Line type="monotone" dataKey="waist_cm" stroke="#f43f5e" strokeWidth={2} name="دور کمر (سانتی‌متر)" />
                      <Line type="monotone" dataKey="arm_cm" stroke="#3b82f6" strokeWidth={2} name="دور بازو (سانتی‌متر)" />
                      <Line type="monotone" dataKey="thigh_cm" stroke="#eab308" strokeWidth={2} name="دور ران (سانتی‌متر)" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Progress Photos side-by-side comparison */}
          <div className="bg-card border border-border p-6 rounded-xl shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-bold text-base text-foreground flex items-center gap-2">
                  <Camera className="w-5 h-5 text-muted-foreground" />
                  <span>مقایسه عکس‌های پیشرفت فیزیک</span>
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">زاویه مدنظر خود را انتخاب کرده و عکس‌های قبل و بعد را مقایسه کنید.</p>
              </div>

              {/* Angle toggle switcher */}
              <div className="flex gap-2">
                {(['front', 'side', 'back'] as const).map(angle => (
                  <button
                    key={angle}
                    onClick={() => setPhotoAngle(angle)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all ${
                      photoAngle === angle
                        ? 'bg-primary border-primary text-primary-foreground'
                        : 'bg-background border-border text-foreground hover:bg-muted'
                    }`}
                  >
                    {angle === 'front' ? 'روبه‌رو' : angle === 'side' ? 'نیم‌رخ' : 'پشت'}
                  </button>
                ))}
              </div>
            </div>

            {progressPhotos.filter(p => p.angle === photoAngle).length < 2 ? (
              <div className="text-center py-12 bg-muted/10 border border-border border-dashed rounded-lg">
                <Camera className="mx-auto h-10 w-10 text-muted-foreground mb-2 opacity-50" />
                <p className="text-xs text-muted-foreground">برای این زاویه حداقل باید ۲ عکس در روزهای متفاوت ثبت کرده باشید.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Photo Pickers */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-semibold text-muted-foreground mb-1">عکس اول (قبل / قدیمی‌تر)</label>
                    <select
                      value={photoLeftId}
                      onChange={(e) => setPhotoLeftId(e.target.value)}
                      className="block w-full rounded-lg border border-input bg-background px-3 py-1.5 text-xs text-foreground focus:outline-none"
                    >
                      {progressPhotos
                        .filter(p => p.angle === photoAngle)
                        .map(p => (
                          <option key={p.id} value={p.id}>{p.taken_at}</option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-muted-foreground mb-1">عکس دوم (بعد / جدیدتر)</label>
                    <select
                      value={photoRightId}
                      onChange={(e) => setPhotoRightId(e.target.value)}
                      className="block w-full rounded-lg border border-input bg-background px-3 py-1.5 text-xs text-foreground focus:outline-none"
                    >
                      {progressPhotos
                        .filter(p => p.angle === photoAngle)
                        .map(p => (
                          <option key={p.id} value={p.id}>{p.taken_at}</option>
                        ))}
                    </select>
                  </div>
                </div>

                {/* Render Photos */}
                <div className="grid grid-cols-2 gap-4 pt-2">
                  <div className="bg-muted/30 border border-border/80 aspect-[3/4] rounded-xl overflow-hidden relative flex items-center justify-center">
                    {leftPhoto ? (
                      <img 
                        src={leftPhoto.storage_path} 
                        alt="Photo Left" 
                        className="object-cover w-full h-full"
                      />
                    ) : (
                      <span className="text-xs text-muted-foreground font-semibold">عکسی پیدا نشد</span>
                    )}
                    <span className="absolute bottom-3 right-3 bg-black/60 text-white text-[10px] font-mono px-2 py-0.5 rounded font-bold">
                      {leftPhoto?.taken_at}
                    </span>
                  </div>

                  <div className="bg-muted/30 border border-border/80 aspect-[3/4] rounded-xl overflow-hidden relative flex items-center justify-center">
                    {rightPhoto ? (
                      <img 
                        src={rightPhoto.storage_path} 
                        alt="Photo Right" 
                        className="object-cover w-full h-full"
                      />
                    ) : (
                      <span className="text-xs text-muted-foreground font-semibold">عکسی پیدا نشد</span>
                    )}
                    <span className="absolute bottom-3 right-3 bg-black/60 text-white text-[10px] font-mono px-2 py-0.5 rounded font-bold">
                      {rightPhoto?.taken_at}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
