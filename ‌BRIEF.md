# بریف پروژه: پلتفرم شخصی تمرین و تغذیه

## معرفی کلی
یک پلتفرم خصوصی و چندکاربره (بدون یوزر عمومی، فقط برای یک گروه دوستانه) برای ثبت و تحلیل برنامه تمرینی و تغذیه‌ای. هر کاربر حساب مستقل خودش را دارد و داده‌های خودش را می‌بیند. **هیچ‌گونه گیمیفیکیشن (امتیاز، بج، لول، لیدربورد رقابتی) در پروژه وجود ندارد.** تمرکز صرفاً روی ثبت دقیق داده و آنالیتیکس شفاف است.

## استک فنی
- **Frontend**: Next.js 14+ (App Router)، TypeScript
- **استایل / دیزاین سیستم**: Tailwind CSS + [Geist Design System](https://vercel.com/geist) — فونت Geist Sans / Geist Mono، رنگ‌ها و توکن‌های Geist (خاکستری‌های نوترال، پس‌زمینه تیره/روشن قابل تاگل، حداقل‌گرا، بدون شلوغی بصری). کامپوننت‌ها را می‌توان بر پایه `geist` (پکیج رسمی Vercel) یا shadcn/ui با تنظیم توکن‌های Geist ساخت.
- **Backend / Database**: Supabase (Postgres + Auth + Storage + Row Level Security)
- **نمودارها**: Recharts یا Tremor
- **Deployment**: Vercel
- **State/Data fetching**: TanStack Query (React Query) + Supabase client

## اصول طراحی
- مینیمال، تمیز، بدون رنگ‌های زننده و بدون هیچ عنصر گیمیفیکیشن
- موبایل-فرست (چون احتمالاً وسط تمرین با گوشی لاگ می‌کنید)
- سرعت ورود اطلاعات مهم‌تر از زیبایی افراطیه — فرم‌های لاگ باید با کمترین تعداد تپ پر بشن

## ساختار احراز هویت
- Supabase Auth (ایمیل/پسورد کافیه، نیازی به Social Login نیست چون بسته‌ست)
- Row Level Security: هر کاربر فقط داده خودش را می‌بیند/می‌نویسد
- یک نقش اختیاری `coach` که اجازه دارد برنامه تمرینی/غذایی برای بقیه بسازد ولی داده‌های لاگ‌شده دیگران را نمی‌بیند مگر خودشان اجازه بدهند (فیلد `is_shared_with_coach`)

---

## دیتابیس (Postgres Schema – Supabase)

### جدول‌های هسته
```sql
-- پروفایل کاربر (تکمیل‌کننده auth.users)
profiles (
  id uuid references auth.users primary key,
  full_name text,
  role text default 'member', -- 'member' | 'coach'
  created_at timestamptz default now()
)

-- کتابخانه حرکات مشترک بین همه (تا اسم حرکت یکسان بمونه برای آنالیز)
exercises (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  muscle_group text, -- سینه، پشت، پا، شونه، ...
  equipment text,
  video_url text,
  created_by uuid references profiles(id),
  created_at timestamptz default now()
)

-- برنامه تمرینی (نسخه‌دار - هر تغییر برنامه یک رکورد جدید)
workout_programs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id),
  title text,
  start_date date,
  end_date date, -- null یعنی هنوز اکتیوه
  is_deload boolean default false,
  notes text,
  created_at timestamptz default now()
)

-- روزهای برنامه (مثلاً روز A، روز B)
program_days (
  id uuid primary key default gen_random_uuid(),
  program_id uuid references workout_programs(id) on delete cascade,
  day_label text, -- 'روز پا', 'روز سینه و پشت بازو'
  day_order int
)

-- حرکات هر روز از برنامه (پیش‌فرض/هدف، نه لاگ واقعی)
program_exercises (
  id uuid primary key default gen_random_uuid(),
  program_day_id uuid references program_days(id) on delete cascade,
  exercise_id uuid references exercises(id),
  target_sets int,
  target_reps text, -- می‌تونه رنج باشه مثل '8-12'
  target_rpe numeric,
  exercise_order int,
  notes text
)

-- لاگ واقعی هر جلسه تمرین
workout_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id),
  program_day_id uuid references program_days(id),
  log_date date not null,
  duration_minutes int,
  overall_notes text,
  created_at timestamptz default now()
)

-- هر ست به صورت جدا (مهم‌ترین جدول برای آنالیتیکس)
workout_log_sets (
  id uuid primary key default gen_random_uuid(),
  workout_log_id uuid references workout_logs(id) on delete cascade,
  exercise_id uuid references exercises(id),
  set_number int,
  weight numeric,
  reps int,
  rpe numeric,
  is_warmup boolean default false,
  notes text
)

-- اندازه‌گیری بدن دوره‌ای
body_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id),
  measured_at date not null,
  weight_kg numeric,
  waist_cm numeric,
  chest_cm numeric,
  arm_cm numeric,
  thigh_cm numeric,
  body_fat_percent numeric
)

-- عکس‌های پیشرفت (فایل واقعی تو Supabase Storage)
progress_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id),
  taken_at date not null,
  storage_path text not null,
  angle text -- 'front' | 'side' | 'back'
)

-- برنامه غذایی هدف (چی باید خورده بشه)
nutrition_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id),
  title text,
  target_calories int,
  target_protein_g int,
  target_carbs_g int,
  target_fat_g int,
  start_date date,
  end_date date
)

-- لاگ روزانه تغذیه (چی واقعاً خورده شد)
nutrition_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id),
  log_date date not null,
  followed_plan boolean, -- پیروی کرد یا نه
  is_cheat_day boolean default false,
  actual_calories int,
  actual_protein_g int,
  actual_carbs_g int,
  actual_fat_g int,
  water_liters numeric,
  sleep_hours numeric,
  notes text
)

-- مکمل‌ها (چک‌لیست روزانه ساده)
supplement_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id),
  log_date date not null,
  supplement_name text,
  taken boolean default false
)
```

### Row Level Security
روی همه جدول‌های شخصی (`workout_logs`, `workout_log_sets`, `body_measurements`, `progress_photos`, `nutrition_logs`, `supplement_logs`) پالیسی بگذار که `user_id = auth.uid()` باشد. جدول `exercises` برای همه خواندنی و قابل افزودن است (کتابخانه مشترک).

---

## صفحات و فیچرها

### ۱. صفحه اصلی / برنامه امروز (`/`)
- برنامه تمرینی همان روز را از `program_days` بر اساس تاریخ/چرخه نمایش می‌دهد
- برای هر حرکت: نام، ست‌های هدف، رپ هدف، RPE هدف
- امکان لاگ سریع هر ست (وزن، تکرار، RPE) با کمترین تعداد تپ
- زیر هر حرکت، عملکرد جلسه قبلی همان حرکت نمایش داده شود (مثلاً «دفعه قبل: ۸۰ کیلو × ۳ ست × ۸ تکرار»)
- تایمر استراحت بین ست‌ها (ساده، بدون افکت‌های اضافه)
- فیلد یادداشت آزاد برای کل جلسه

### ۲. تب تحلیل‌ها (`/analytics`)
دو زیر-تب:

**تحلیل تمرینی:**
- نمودار روند حجم تمرین (Volume = وزن × تکرار × ست) در طول زمان، به‌تفکیک حرکت
- محاسبه e1RM (تخمین یک تکرار حداکثر با فرمول Epley) از روی ست‌های ساب‌مکزیمال
- روند RPE برای هر حرکت در طول زمان
- رکوردهای شخصی (PR) هر حرکت
- هیت‌مپ تقویمی روزهای تمرین‌شده
- فیلتر بر اساس بازه زمانی و گروه عضلانی

**تحلیل تغذیه:**
- روند وزن بدن با میانگین متحرک ۷ روزه
- نمودار پروتئین/کالری روزانه در مقابل هدف
- درصد روزهایی که برنامه رعایت شده / چیت شده
- مقایسه عکس‌های پیشرفت کنار هم بر اساس تاریخ
- روند اندازه‌گیری‌های بدنی (دور کمر، بازو و غیره)

### ۳. تب تغذیه (`/nutrition`)
- نمایش برنامه غذایی فعال (هدف کالری/ماکرو)
- فرم لاگ روزانه: پیروی از برنامه / چیت / کالری و ماکروی واقعی / آب / خواب
- چک‌لیست مکمل‌های روزانه

### ۴. صفحه مدیریت برنامه (`/programs`)
- ساخت/ویرایش برنامه تمرینی جدید (فقط نقش coach یا خود کاربر)
- آرشیو نسخه‌های قبلی برنامه (قابل مشاهده، غیرقابل ویرایش)
- تگ کردن یک بازه به‌عنوان دیلود

### ۵. صفحه مقایسه دوستانه (`/compare`) — بدون گیمیفیکیشن
- جدول ساده و خنثی: رکورد هر نفر روی حرکات اصلی (اسکوات، پرس سینه، ددلیفت و غیره)
- بدون بج، امتیاز یا رتبه‌بندی؛ فقط عدد کنار عدد

### ۶. کتابخانه حرکات (`/exercises`)
- لیست حرکات مشترک با امکان افزودن حرکت جدید توسط هر کاربر
- جلوگیری از دوباره‌کاری (سرچ قبل از افزودن) تا آنالیز خراب نشود

### ۷. تنظیمات (`/settings`)
- ویرایش پروفایل
- Export کامل داده‌های خودش به CSV/JSON
- تنظیم واحد (کیلوگرم/پوند)

---

## اولویت‌بندی پیاده‌سازی (MVP → بعد)
1. Auth + Profiles + RLS پایه
2. کتابخانه حرکات + برنامه تمرینی + صفحه لاگ امروز
3. تحلیل تمرینی (نمودار حجم و e1RM)
4. تغذیه (پلن + لاگ روزانه)
5. تحلیل تغذیه + عکس پیشرفت
6. صفحه مقایسه + export داده

## نکات مهم برای Cursor
- از ابتدا با TypeScript strict mode کار کن
- Supabase client را در یک `lib/supabase.ts` مرکزی بساز (client-side و server-side جدا، با `@supabase/ssr`)
- تایپ‌های دیتابیس را با `supabase gen types typescript` تولید و در پروژه استفاده کن تا با schema همگام بماند
- فرم‌ها را با `react-hook-form` + `zod` validate کن
- کامپوننت‌های UI را بر اساس توکن‌های Geist (فونت، رنگ، radius، spacing) بساز؛ به `pages/`/`app/` ظاهر تمیز و نئوترال Vercel-style بده (دیزاین‌های خاکستری تیره/روشن، تایپوگرافی قوی، بدون رنگ‌های اشباع‌شده)


git hub repo : https://github.com/Behrad-Mahdavi/Dezh.git