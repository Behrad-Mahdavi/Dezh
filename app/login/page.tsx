'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/utils/supabase/client';
import { Dumbbell } from 'lucide-react';

export default function LoginPage() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<'member' | 'coach'>('member');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const router = useRouter();
  const supabase = createClient();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      if (isSignUp) {
        // Sign up logic
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
              role: role,
            },
          },
        });

        if (signUpError) throw signUpError;

        // Note: If email confirmation is enabled, they need to check email.
        // Otherwise, they might be logged in directly.
        if (data.session) {
          router.push('/');
          router.refresh();
        } else {
          setSuccessMsg('ثبت‌نام با موفقیت انجام شد. در صورت نیاز ایمیل خود را تایید کنید، سپس وارد شوید.');
          setIsSignUp(false);
        }
      } else {
        // Sign in logic
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (signInError) throw signInError;

        router.push('/');
        router.refresh();
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'خطایی رخ داد. دوباره تلاش کنید.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-8 bg-card border border-border p-8 rounded-xl shadow-sm">
        <div className="flex flex-col items-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary text-primary-foreground mb-4">
            <Dumbbell className="h-6 w-6" />
          </div>
          <h2 className="text-center text-3xl font-extrabold tracking-tight text-foreground">
            {isSignUp ? 'ایجاد حساب کاربری جدید' : 'ورود به پلتفرم TRAINOS'}
          </h2>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            یک پلتفرم خصوصی و بدون عناصر گیمیفیکیشن برای ثبت تمرین و تغذیه
          </p>
        </div>

        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          {error && (
            <div className="rounded-md bg-destructive/10 p-4 border border-destructive/20 text-sm text-destructive text-center font-medium">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="rounded-md bg-emerald-500/10 p-4 border border-emerald-500/20 text-sm text-emerald-500 text-center font-medium">
              {successMsg}
            </div>
          )}

          <div className="space-y-4">
            {isSignUp && (
              <div>
                <label htmlFor="full-name" className="block text-sm font-medium text-foreground mb-1">
                  نام و نام خانوادگی
                </label>
                <input
                  id="full-name"
                  name="fullName"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm placeholder-muted-foreground focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                  placeholder="مثال: علی رضایی"
                />
              </div>
            )}

            <div>
              <label htmlFor="email-address" className="block text-sm font-medium text-foreground mb-1">
                آدرس ایمیل
              </label>
              <input
                id="email-address"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm placeholder-muted-foreground focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                placeholder="example@email.com"
              />
            </div>

            <div>
              <label htmlFor="password-input" className="block text-sm font-medium text-foreground mb-1">
                رمز عبور
              </label>
              <input
                id="password-input"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm placeholder-muted-foreground focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                placeholder="••••••••"
              />
            </div>

            {isSignUp && (
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  نقش در سیستم
                </label>
                <div className="grid grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => setRole('member')}
                    className={`py-2 px-4 rounded-md text-sm border font-medium transition-colors ${
                      role === 'member'
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-background text-foreground border-border hover:bg-muted'
                    }`}
                  >
                    ورزشکار (Member)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('coach')}
                    className={`py-2 px-4 rounded-md text-sm border font-medium transition-colors ${
                      role === 'coach'
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-background text-foreground border-border hover:bg-muted'
                    }`}
                  >
                    مربی (Coach)
                  </button>
                </div>
              </div>
            )}
          </div>

          <div>
            <button
              type="submit"
              disabled={loading}
              className="flex w-full justify-center rounded-md bg-primary py-2.5 px-4 text-sm font-semibold text-primary-foreground shadow-sm hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50 transition-opacity"
            >
              {loading ? 'در حال ارتباط...' : isSignUp ? 'ثبت‌نام حساب کاربری' : 'ورود به حساب'}
            </button>
          </div>
        </form>

        <div className="text-center mt-6">
          <button
            type="button"
            onClick={() => {
              setIsSignUp(!isSignUp);
              setError(null);
              setSuccessMsg(null);
            }}
            className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            {isSignUp ? 'قبلاً ثبت‌نام کرده‌اید؟ ورود به حساب' : 'حساب کاربری ندارید؟ ثبت‌نام جدید'}
          </button>
        </div>
      </div>
    </div>
  );
}
