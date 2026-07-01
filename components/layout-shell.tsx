'use client';

import React from 'react';
import { useAuth } from '@/app/providers';
import Nav from './nav';

export default function LayoutShell({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  // If auth is loading, render a minimalist loading state in theme colors
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
          <span className="text-sm text-muted-foreground font-medium">در حال بارگذاری...</span>
        </div>
      </div>
    );
  }

  // If not logged in, just render children directly (e.g. for login page)
  if (!user) {
    return <div className="flex-1 flex flex-col">{children}</div>;
  }

  // If logged in, render with sidebar (desktop) or bottom dock (mobile)
  return (
    <div className="flex-1 flex flex-col md:flex-row-reverse min-h-screen">
      <Nav />
      <main className="flex-1 min-w-0 md:mr-64 pb-20 md:pb-6 p-4 md:p-8 max-w-7xl mx-auto w-full">
        {children}
      </main>
    </div>
  );
}
