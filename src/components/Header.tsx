import React, { useState } from 'react';
import { 
  Sparkles, 
  LayoutDashboard, 
  Bot, 
  CalendarCheck, 
  BookOpenCheck, 
  BrainCircuit, 
  Timer, 
  Flame, 
  Award, 
  Moon, 
  Sun, 
  User, 
  LogOut, 
  LogIn 
} from 'lucide-react';
import { motion } from 'motion/react';
import { ActiveTab } from '../types';
import { useAuth } from '../context/AuthContext';

interface HeaderProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  darkMode: boolean;
  setDarkMode: (val: boolean | ((prev: boolean) => boolean)) => void;
  onOpenAuthModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  darkMode,
  setDarkMode,
  onOpenAuthModal,
}) => {
  const { user, signOutUser } = useAuth();
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const navItems: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'coach', label: 'AI Coach', icon: <Bot className="w-4 h-4" /> },
    { id: 'planner', label: 'Planner', icon: <CalendarCheck className="w-4 h-4" /> },
    { id: 'notes', label: 'Notes', icon: <BookOpenCheck className="w-4 h-4" /> },
    { id: 'quiz', label: 'Quizzes', icon: <BrainCircuit className="w-4 h-4" /> },
    { id: 'timer', label: 'Focus Timer', icon: <Timer className="w-4 h-4" /> },
  ];

  return (
    <header className="sticky top-0 z-40 w-full px-4 py-3 backdrop-blur-xl bg-white/60 dark:bg-slate-900/60 border-b border-white/20 dark:border-white/10 shadow-sm transition-colors duration-300">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 md:gap-4">
        
        {/* Logo */}
        <div 
          className="flex items-center gap-2.5 cursor-pointer group select-none"
          onClick={() => setActiveTab('dashboard')}
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-500 to-cyan-400 p-0.5 shadow-md shadow-blue-500/20 group-hover:shadow-blue-500/40 transition-all duration-300">
            <div className="w-full h-full bg-white/90 dark:bg-slate-950/90 rounded-[10px] flex items-center justify-center backdrop-blur-sm">
              <Sparkles className="w-5 h-5 text-blue-600 dark:text-blue-400 group-hover:rotate-12 transition-transform duration-300" />
            </div>
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5">
              StudyFlow <span className="text-xs px-1.5 py-0.5 rounded-full bg-blue-500/10 dark:bg-blue-400/20 text-blue-600 dark:text-blue-400 font-semibold border border-blue-500/20">AI</span>
            </span>
          </div>
        </div>

        {/* Liquid Pill Navigation */}
        <nav className="hidden lg:flex items-center gap-1 p-1.5 rounded-2xl bg-slate-200/50 dark:bg-slate-800/50 backdrop-blur-md border border-white/30 dark:border-white/10 shadow-inner">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`relative px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all duration-200 ${
                  isActive
                    ? 'text-blue-600 dark:text-blue-400 font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="activeTabPill"
                    className="absolute inset-0 rounded-xl bg-white dark:bg-slate-900 shadow-md border border-slate-200/80 dark:border-slate-700/80"
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  {item.icon}
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Right Section: Streak, Level, Theme, Profile */}
        <div className="flex items-center gap-2">
          
          {/* User Streak */}
          {user && (
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 dark:bg-amber-400/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-xs font-bold shadow-xs">
              <Flame className="w-4 h-4 fill-amber-500 text-amber-500 animate-pulse" />
              <span>{user.streakDays || 1}d Streak</span>
            </div>
          )}

          {/* User Level Badge */}
          {user && (
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-500/10 dark:bg-indigo-400/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 text-xs font-bold shadow-xs">
              <Award className="w-4 h-4" />
              <span>Lvl {user.level || 1}</span>
            </div>
          )}

          {/* Dark / Light Mode Toggle */}
          <button
            onClick={() => setDarkMode((prev) => !prev)}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors border border-slate-200 dark:border-slate-700 shadow-xs"
            title="Toggle theme"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
          </button>

          {/* Profile / Auth Menu */}
          <div className="relative">
            <button
              onClick={() => setShowProfileMenu((prev) => !prev)}
              className="flex items-center gap-2 p-1 rounded-full bg-slate-200/60 dark:bg-slate-800/60 hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors border border-slate-300 dark:border-slate-700"
            >
              <img
                src={user?.photoURL || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80'}
                alt="Avatar"
                className="w-7 h-7 rounded-full object-cover ring-2 ring-blue-500/30"
              />
            </button>

            {/* Profile Dropdown */}
            {showProfileMenu && (
              <div className="absolute right-0 mt-2 w-56 p-2 rounded-2xl glass-panel shadow-2xl border border-white/30 dark:border-white/10 z-50 text-xs">
                <div className="p-2.5 border-b border-slate-200/50 dark:border-slate-800">
                  <p className="font-bold text-slate-900 dark:text-white truncate">{user?.displayName || 'Scholar'}</p>
                  <p className="text-slate-500 dark:text-slate-400 truncate text-[11px]">{user?.email || 'Guest Account'}</p>
                  {user?.isGuest && (
                    <span className="mt-1 inline-block px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 font-medium text-[10px]">
                      Guest Mode
                    </span>
                  )}
                </div>

                <div className="py-1">
                  {user?.isGuest ? (
                    <button
                      onClick={() => {
                        setShowProfileMenu(false);
                        onOpenAuthModal();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30 font-semibold transition-colors"
                    >
                      <LogIn className="w-4 h-4" />
                      Sign In to Sync
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        setShowProfileMenu(false);
                        signOutUser();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/30 font-semibold transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign Out
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

        </div>
      </div>

      {/* Mobile Navigation Bar */}
      <div className="lg:hidden flex items-center justify-around mt-2 pt-2 border-t border-slate-200/40 dark:border-slate-800/40">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={`flex flex-col items-center gap-0.5 p-1 rounded-lg text-[10px] font-medium transition-colors ${
              activeTab === item.id
                ? 'text-blue-600 dark:text-blue-400 font-bold'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>
    </header>
  );
};
