import { createBrowserClient, createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

// Database types interface
export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string | null;
          role: 'member' | 'coach';
          is_shared_with_coach: boolean;
          created_at: string;
        };
        Insert: {
          id: string;
          full_name?: string | null;
          role?: 'member' | 'coach';
          is_shared_with_coach?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string | null;
          role?: 'member' | 'coach';
          is_shared_with_coach?: boolean;
          created_at?: string;
        };
      };
      exercises: {
        Row: {
          id: string;
          name: string;
          muscle_group: string | null;
          equipment: string | null;
          video_url: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          muscle_group?: string | null;
          equipment?: string | null;
          video_url?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          muscle_group?: string | null;
          equipment?: string | null;
          video_url?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
      };
      workout_programs: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          start_date: string;
          end_date: string | null;
          is_deload: boolean;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          start_date?: string;
          end_date?: string | null;
          is_deload?: boolean;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          start_date?: string;
          end_date?: string | null;
          is_deload?: boolean;
          notes?: string | null;
          created_at?: string;
        };
      };
      program_days: {
        Row: {
          id: string;
          program_id: string;
          day_label: string;
          day_order: number;
        };
        Insert: {
          id?: string;
          program_id: string;
          day_label: string;
          day_order: number;
        };
        Update: {
          id?: string;
          program_id?: string;
          day_label?: string;
          day_order?: number;
        };
      };
      program_exercises: {
        Row: {
          id: string;
          program_day_id: string;
          exercise_id: string;
          target_sets: number;
          target_reps: string;
          target_rpe: number | null;
          exercise_order: number;
          notes: string | null;
        };
        Insert: {
          id?: string;
          program_day_id: string;
          exercise_id: string;
          target_sets: number;
          target_reps: string;
          target_rpe?: number | null;
          exercise_order: number;
          notes?: string | null;
        };
        Update: {
          id?: string;
          program_day_id?: string;
          exercise_id?: string;
          target_sets?: number;
          target_reps?: string;
          target_rpe?: number | null;
          exercise_order?: number;
          notes?: string | null;
        };
      };
      workout_logs: {
        Row: {
          id: string;
          user_id: string;
          program_day_id: string | null;
          log_date: string;
          duration_minutes: number | null;
          overall_notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          program_day_id?: string | null;
          log_date?: string;
          duration_minutes?: number | null;
          overall_notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          program_day_id?: string | null;
          log_date?: string;
          duration_minutes?: number | null;
          overall_notes?: string | null;
          created_at?: string;
        };
      };
      workout_log_sets: {
        Row: {
          id: string;
          workout_log_id: string;
          exercise_id: string;
          set_number: number;
          weight: number;
          reps: number;
          rpe: number | null;
          is_warmup: boolean;
          notes: string | null;
        };
        Insert: {
          id?: string;
          workout_log_id: string;
          exercise_id: string;
          set_number: number;
          weight: number;
          reps: number;
          rpe?: number | null;
          is_warmup?: boolean;
          notes?: string | null;
        };
        Update: {
          id?: string;
          workout_log_id?: string;
          exercise_id?: string;
          set_number?: number;
          weight?: number;
          reps?: number;
          rpe?: number | null;
          is_warmup?: boolean;
          notes?: string | null;
        };
      };
      body_measurements: {
        Row: {
          id: string;
          user_id: string;
          measured_at: string;
          weight_kg: number | null;
          waist_cm: number | null;
          chest_cm: number | null;
          arm_cm: number | null;
          thigh_cm: number | null;
          body_fat_percent: number | null;
        };
        Insert: {
          id?: string;
          user_id?: string;
          measured_at?: string;
          weight_kg?: number | null;
          waist_cm?: number | null;
          chest_cm?: number | null;
          arm_cm?: number | null;
          thigh_cm?: number | null;
          body_fat_percent?: number | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          measured_at?: string;
          weight_kg?: number | null;
          waist_cm?: number | null;
          chest_cm?: number | null;
          arm_cm?: number | null;
          thigh_cm?: number | null;
          body_fat_percent?: number | null;
        };
      };
      progress_photos: {
        Row: {
          id: string;
          user_id: string;
          taken_at: string;
          storage_path: string;
          angle: 'front' | 'side' | 'back' | null;
        };
        Insert: {
          id?: string;
          user_id?: string;
          taken_at?: string;
          storage_path: string;
          angle?: 'front' | 'side' | 'back' | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          taken_at?: string;
          storage_path?: string;
          angle?: 'front' | 'side' | 'back' | null;
        };
      };
      nutrition_plans: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          target_calories: number;
          target_protein_g: number;
          target_carbs_g: number;
          target_fat_g: number;
          start_date: string;
          end_date: string | null;
        };
        Insert: {
          id?: string;
          user_id?: string;
          title: string;
          target_calories: number;
          target_protein_g: number;
          target_carbs_g: number;
          target_fat_g: number;
          start_date?: string;
          end_date?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          target_calories?: number;
          target_protein_g?: number;
          target_carbs_g?: number;
          target_fat_g?: number;
          start_date?: string;
          end_date?: string | null;
        };
      };
      nutrition_logs: {
        Row: {
          id: string;
          user_id: string;
          log_date: string;
          followed_plan: boolean | null;
          is_cheat_day: boolean;
          actual_calories: number | null;
          actual_protein_g: number | null;
          actual_carbs_g: number | null;
          actual_fat_g: number | null;
          water_liters: number | null;
          sleep_hours: number | null;
          notes: string | null;
        };
        Insert: {
          id?: string;
          user_id?: string;
          log_date?: string;
          followed_plan?: boolean | null;
          is_cheat_day?: boolean;
          actual_calories?: number | null;
          actual_protein_g?: number | null;
          actual_carbs_g?: number | null;
          actual_fat_g?: number | null;
          water_liters?: number | null;
          sleep_hours?: number | null;
          notes?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          log_date?: string;
          followed_plan?: boolean | null;
          is_cheat_day?: boolean;
          actual_calories?: number | null;
          actual_protein_g?: number | null;
          actual_carbs_g?: number | null;
          actual_fat_g?: number | null;
          water_liters?: number | null;
          sleep_hours?: number | null;
          notes?: string | null;
        };
      };
      supplement_logs: {
        Row: {
          id: string;
          user_id: string;
          log_date: string;
          supplement_name: string;
          taken: boolean;
        };
        Insert: {
          id?: string;
          user_id?: string;
          log_date?: string;
          supplement_name: string;
          taken?: boolean;
        };
        Update: {
          id?: string;
          user_id?: string;
          log_date?: string;
          supplement_name?: string;
          taken?: boolean;
        };
      };
    };
  };
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder-url.supabase.co';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-anon-key';

// 1. Browser Client (Client Components)
export function createClient() {
  return createBrowserClient<Database>(supabaseUrl, supabaseAnonKey);
}

// 2. Server Client (Server Components, Route Handlers, Server Actions)
// Note: In Next.js 16, cookies() is asynchronous and must be awaited.
export async function createClientServer() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    supabaseUrl,
    supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // The `setAll` method can be called from a Server Component.
            // This can be ignored if you have middleware refreshing user sessions.
          }
        },
      },
    }
  );
}
