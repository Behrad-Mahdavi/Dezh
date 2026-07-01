'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth, useTheme } from '@/app/providers';
import { 
  Dumbbell, 
  Apple, 
  BarChart2, 
  FolderGit2, 
  Users, 
  Settings, 
  LogOut, 
  Sun, 
  Moon,
  Library
} from 'lucide-react';

export default function Nav() {
  const pathname = usePathname();
  const { user, profile, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();

  // If user is not authenticated, do not show navigation
  if (!user) return null;

  const navItems = [
    { name: 'تمرین امروز', path: '/', icon: Dumbbell },
    { name: 'تغذیه', path: '/nutrition', icon: Apple },
    { name: 'آنالیتیکس', path: '/analytics', icon: BarChart2 },
    { name: 'برنامه‌ها', path: '/programs', icon: FolderGit2 },
    { name: 'کتابخانه حرکات', path: '/exercises', icon: Library },
    { name: 'تنظیمات', path: '/settings', icon: Settings },
  ];

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 md:right-0 bg-card border-l border-border z-20">
        <div className="flex-1 flex flex-col min-h-0">
          {/* Logo/Header */}
          <div className="flex items-center justify-between h-16 px-6 border-b border-border">
            <h1 className="text-xl font-bold tracking-tight text-foreground">TRAINOS</h1>
            <button 
              onClick={toggleTheme} 
              className="p-2 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
            {navItems.map((item) => {
              const isActive = pathname === item.path;
              const Icon = item.icon;
              return (
                <Link
                  key={item.path}
                  href={item.path}
                  className={`flex items-center px-4 py-3 text-sm font-medium rounded-lg transition-colors group ${
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  <Icon className={`ml-3 h-5 w-5 ${isActive ? 'text-primary-foreground' : 'text-muted-foreground group-hover:text-foreground'}`} />
                  <span>{item.name}</span>
                </Link>
              );
            })}
          </nav>

          {/* Profile & Logout */}
          <div className="p-4 border-t border-border bg-card">
            <div className="flex items-center justify-between">
              <div className="flex flex-col max-w-[150px]">
                <span className="text-sm font-semibold truncate text-foreground">
                  {profile?.full_name || user.email?.split('@')[0]}
                </span>
                <span className="text-xs text-muted-foreground capitalize">
                  {profile?.role === 'coach' ? 'مربی' : 'ورزشکار'}
                </span>
              </div>
              <button
                onClick={() => signOut()}
                className="p-2 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                title="خروج از حساب"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-card border-t border-border z-30 pb-safe">
        <nav className="flex justify-around items-center h-16 px-2">
          {navItems.map((item) => {
            const isActive = pathname === item.path;
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                href={item.path}
                className={`flex flex-col items-center justify-center flex-1 py-1 text-[10px] font-medium transition-colors ${
                  isActive ? 'text-foreground' : 'text-muted-foreground'
                }`}
              >
                <div className={`p-1.5 rounded-lg mb-0.5 transition-colors ${isActive ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <span className="truncate max-w-[64px]">{item.name.split(' ')[0]}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 left-0 right-0 h-14 bg-card border-b border-border flex items-center justify-between px-4 z-20">
        <h1 className="text-lg font-bold text-foreground">TRAINOS</h1>
        <div className="flex items-center gap-2">
          <button 
            onClick={toggleTheme} 
            className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            onClick={() => signOut()}
            className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>
    </>
  );
}
