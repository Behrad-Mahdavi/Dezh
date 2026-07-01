'use client';

import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/utils/supabase/client';
import { useAuth } from '@/app/providers';
import { Settings, Save, Download, Shield, Sliders, User, Info } from 'lucide-react';

interface Profile {
  id: string;
  full_name: string | null;
  role: 'member' | 'coach';
  is_shared_with_coach: boolean;
}

export default function SettingsPage() {
  const { user, profile, refreshProfile } = useAuth();
  const queryClient = useQueryClient();
  const supabase = createClient();

  // Local form states
  const [fullName, setFullName] = useState('');
  const [isShared, setIsShared] = useState(false);
  const [unit, setUnit] = useState<'kg' | 'lbs'>('kg');
  const [saveLoading, setSaveLoading] = useState(false);

  // Sync profile details to form
  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || '');
      setIsShared(profile.is_shared_with_coach || false);
    }
  }, [profile]);

  // Sync unit setting from localStorage
  useEffect(() => {
    const savedUnit = localStorage.getItem('user_unit') as 'kg' | 'lbs' | null;
    if (savedUnit) {
      setUnit(savedUnit);
    }
  }, []);

  // Save Settings Mutation
  const saveMutation = useMutation({
    mutationFn: async () => {
      setSaveLoading(true);
      // 1. Update Profile in DB
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: fullName.trim(),
          is_shared_with_coach: isShared,
        })
        .eq('id', user?.id);

      if (error) throw error;

      // 2. Save unit preference in localStorage
      localStorage.setItem('user_unit', unit);
    },
    onSuccess: () => {
      refreshProfile();
      queryClient.invalidateQueries({ queryKey: ['activeNutritionPlan'] });
      queryClient.invalidateQueries({ queryKey: ['todayLog'] });
      alert('تنظیمات با موفقیت ذخیره شدند.');
    },
    onError: (err: any) => {
      alert('خطا در ذخیره تنظیمات: ' + err.message);
    },
    onSettled: () => {
      setSaveLoading(false);
    }
  });

  // Export full user data logic
  const handleExportJSON = async () => {
    try {
      // Gather all user data
      const [
        { data: logs },
        { data: nutrition },
        { data: supplements },
        { data: measurements },
        { data: photos }
      ] = await Promise.all([
        supabase.from('workout_logs').select('*, workout_log_sets(*)').eq('user_id', user?.id),
        supabase.from('nutrition_logs').select('*').eq('user_id', user?.id),
        supabase.from('supplement_logs').select('*').eq('user_id', user?.id),
        supabase.from('body_measurements').select('*').eq('user_id', user?.id),
        supabase.from('progress_photos').select('*').eq('user_id', user?.id)
      ]);

      const fullData = {
        profile,
        workout_logs: logs || [],
        nutrition_logs: nutrition || [],
        supplement_logs: supplements || [],
        body_measurements: measurements || [],
        progress_photos: photos || [],
        exported_at: new Date().toISOString(),
      };

      // Create download link
      const blob = new Blob([JSON.stringify(fullData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `trainos-data-export-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e: any) {
      alert('خطا در خروجی گرفتن داده‌ها: ' + e.message);
    }
  };

  const handleExportCSV = async () => {
    try {
      // Gather workout log sets specifically
      const { data, error } = await supabase
        .from('workout_log_sets')
        .select('weight, reps, rpe, is_warmup, exercise:exercises(name), workout_logs(log_date)')
        .eq('workout_logs.user_id', user?.id);

      if (error) throw error;
      if (!data || data.length === 0) {
        alert('هیچ لاگ تمرینی برای خروجی گرفتن وجود ندارد.');
        return;
      }

      // Format to CSV
      const headers = ['Date', 'Exercise', 'Set Number', 'Weight (kg)', 'Reps', 'RPE', 'Is Warmup'];
      
      const rows = data.map((row: any) => [
        row.workout_logs?.log_date || '',
        row.exercise?.name || '',
        row.set_number || '',
        row.weight || '',
        row.reps || '',
        row.rpe || '',
        row.is_warmup ? 'TRUE' : 'FALSE'
      ]);

      const csvContent = [
        headers.join(','),
        ...rows.map(e => e.map(val => `"${val}"`).join(','))
      ].join('\n');

      // Create download link
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `trainos-workouts-export-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e: any) {
      alert('خطا در خروجی گرفتن داده‌ها: ' + e.message);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
          <Settings className="w-6 h-6 text-primary" />
          <span>تنظیمات سیستم</span>
        </h2>
        <p className="text-sm text-muted-foreground">پروفایل کاربری، دسترسی‌های مربی، واحدها و پشتیبان‌گیری از داده‌ها.</p>
      </div>

      {/* Profile & Info Edit Form */}
      <div className="bg-card border border-border p-6 rounded-xl shadow-sm space-y-6">
        <h3 className="font-bold text-base text-foreground flex items-center gap-2">
          <User className="w-4 h-4 text-muted-foreground" />
          <span>تنظیمات پروفایل</span>
        </h3>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-foreground mb-1">نام و نام خانوادگی</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-ring focus:outline-none"
              placeholder="مثال: علی رضایی"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground mb-1">ایمیل حساب (غیرقابل تغییر)</label>
            <input
              type="text"
              disabled
              value={user?.email || ''}
              className="block w-full rounded-lg border border-input bg-muted px-3 py-2 text-sm text-muted-foreground font-mono"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">نقش شما</label>
              <div className="py-2 px-3 bg-muted/50 border border-border rounded-lg text-xs font-bold capitalize text-muted-foreground">
                {profile?.role === 'coach' ? 'مربی (Coach)' : 'ورزشکار (Member)'}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">واحد سنجش وزن</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as 'kg' | 'lbs')}
                className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none"
              >
                <option value="kg">کیلوگرم (kg)</option>
                <option value="lbs">پوند (lbs)</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Coach Permission Config */}
      <div className="bg-card border border-border p-6 rounded-xl shadow-sm space-y-4">
        <div className="flex justify-between items-start gap-4">
          <div className="space-y-1">
            <h3 className="font-bold text-base text-foreground flex items-center gap-2">
              <Shield className="w-4 h-4 text-muted-foreground" />
              <span>اشتراک‌گذاری داده‌ها با مربی</span>
            </h3>
            <p className="text-xs text-muted-foreground">
              با فعال کردن این گزینه، مربیان پلتفرم اجازه خواهند داشت لاگ‌های روزانه تمرین و تغذیه شما را مشاهده و بررسی کنند.
            </p>
          </div>
          
          <input
            type="checkbox"
            checked={isShared}
            onChange={(e) => setIsShared(e.target.checked)}
            className="rounded border-input text-primary focus:ring-ring h-5 w-5 bg-background cursor-pointer"
          />
        </div>
      </div>

      {/* Save Button */}
      <div className="flex justify-end">
        <button
          onClick={() => saveMutation.mutate()}
          disabled={saveLoading}
          className="flex items-center gap-2 px-6 py-2.5 text-sm font-semibold bg-primary text-primary-foreground rounded-lg hover:opacity-90 disabled:opacity-50 transition-opacity"
        >
          <Save className="w-4 h-4" />
          <span>{saveLoading ? 'در حال ذخیره‌سازی...' : 'ذخیره تنظیمات'}</span>
        </button>
      </div>

      {/* Backup / Export Data */}
      <div className="bg-card border border-border p-6 rounded-xl shadow-sm space-y-6">
        <div className="space-y-1">
          <h3 className="font-bold text-base text-foreground flex items-center gap-2">
            <Download className="w-4 h-4 text-muted-foreground" />
            <span>خروجی گرفتن و بک‌آپ داده‌ها</span>
          </h3>
          <p className="text-xs text-muted-foreground">
            شما مالک تمام داده‌های خود هستید. در هر زمان می‌توانید کل داده‌های ثبت شده خود را به صورت آفلاین دانلود کنید.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            onClick={handleExportJSON}
            className="flex items-center justify-center gap-2 border border-border bg-background hover:bg-muted p-4 rounded-lg text-sm font-semibold text-foreground transition-colors"
          >
            <Download className="w-4 h-4 text-muted-foreground" />
            <div className="text-right">
              <span className="block font-bold">خروجی کامل JSON</span>
              <span className="block text-[10px] text-muted-foreground mt-0.5">تمام لاگ‌ها، اندازه‌گیری‌ها و عکس‌ها</span>
            </div>
          </button>

          <button
            onClick={handleExportCSV}
            className="flex items-center justify-center gap-2 border border-border bg-background hover:bg-muted p-4 rounded-lg text-sm font-semibold text-foreground transition-colors"
          >
            <Download className="w-4 h-4 text-muted-foreground" />
            <div className="text-right">
              <span className="block font-bold">خروجی تمرینات به CSV</span>
              <span className="block text-[10px] text-muted-foreground mt-0.5">جدول تمیز و آماده وارد کردن به اکسل</span>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
