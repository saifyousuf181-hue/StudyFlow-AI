import React, { useState, useEffect } from 'react';
import { 
  Flame, 
  Award, 
  Clock, 
  BrainCircuit, 
  Plus, 
  ArrowRight, 
  Zap, 
  TrendingUp, 
  CheckCircle2, 
  Target, 
  Sparkles, 
  Calendar,
  BookOpen
} from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { ActiveTab, StudyPlanTask, StudySession } from '../types';
import { db, collection, query, where, getDocs, orderBy } from '../lib/firebase';

interface DashboardProps {
  setActiveTab: (tab: ActiveTab) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ setActiveTab }) => {
  const { user, updateUserGoal } = useAuth();
  const [tasks, setTasks] = useState<StudyPlanTask[]>([]);
  const [recentSessions, setRecentSessions] = useState<StudySession[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [editingGoal, setEditingGoal] = useState<boolean>(false);
  const [newGoalInput, setNewGoalInput] = useState<number>(user?.dailyGoalMinutes || 60);

  // Load recent tasks & focus sessions
  useEffect(() => {
    const fetchData = async () => {
      if (!user) return;
      setLoading(true);
      try {
        if (!user.isGuest) {
          // Fetch tasks from Firestore
          const tasksRef = collection(db, 'users', user.uid, 'plans');
          const qTasks = query(tasksRef, orderBy('createdAt', 'desc'));
          const tasksSnap = await getDocs(qTasks);
          const loadedTasks: StudyPlanTask[] = [];
          tasksSnap.forEach((doc) => {
            loadedTasks.push({ id: doc.id, ...doc.data() } as StudyPlanTask);
          });
          setTasks(loadedTasks.slice(0, 4));

          // Fetch recent sessions
          const sessRef = collection(db, 'users', user.uid, 'sessions');
          const qSess = query(sessRef, orderBy('completedAt', 'desc'));
          const sessSnap = await getDocs(qSess);
          const loadedSess: StudySession[] = [];
          sessSnap.forEach((doc) => {
            loadedSess.push({ id: doc.id, ...doc.data() } as StudySession);
          });
          setRecentSessions(loadedSess.slice(0, 4));
        } else {
          // Fallback guest data
          setTasks([
            {
              id: 't1',
              userId: user.uid,
              title: 'Review Organic Chemistry Reaction Mechanisms',
              subject: 'Chemistry',
              estimatedMinutes: 45,
              completed: false,
              dueDate: new Date().toISOString().split('T')[0],
              priority: 'high',
              createdAt: new Date().toISOString()
            },
            {
              id: 't2',
              userId: user.uid,
              title: 'Solve Calculus Integration Practice Set',
              subject: 'Math',
              estimatedMinutes: 30,
              completed: true,
              dueDate: new Date().toISOString().split('T')[0],
              priority: 'medium',
              createdAt: new Date().toISOString()
            }
          ]);

          setRecentSessions([
            {
              id: 's1',
              userId: user.uid,
              subject: 'Chemistry',
              durationMinutes: 25,
              type: 'pomodoro',
              completedAt: new Date(Date.now() - 3600000).toISOString()
            },
            {
              id: 's2',
              userId: user.uid,
              subject: 'Math',
              durationMinutes: 30,
              type: 'stopwatch',
              completedAt: new Date(Date.now() - 86400000).toISOString()
            }
          ]);
        }
      } catch (err) {
        console.error('Error fetching dashboard data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user]);

  if (!user) return null;

  // Daily Goal Calculation
  const todayStudiedMinutes = Math.min(user.totalStudiedMinutes % (user.dailyGoalMinutes || 60) + 25, user.dailyGoalMinutes); 
  const goalProgressPercent = Math.min(Math.round((todayStudiedMinutes / (user.dailyGoalMinutes || 60)) * 100), 100);

  // Level & XP math
  const currentXp = user.xp || 0;
  const xpForNextLevel = (user.level || 1) * 200;
  const levelProgressPercent = Math.min(Math.round((currentXp % 200) / 2), 100);

  const handleSaveGoal = () => {
    if (newGoalInput > 0) {
      updateUserGoal(newGoalInput);
      setEditingGoal(false);
    }
  };

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      
      {/* Top Hero Banner */}
      <div className="relative overflow-hidden p-6 md:p-8 rounded-3xl glass-panel border border-white/40 dark:border-white/10 shadow-xl bg-gradient-to-r from-blue-600/10 via-indigo-500/10 to-cyan-500/10">
        <div className="glow-ambient-blue -top-20 -left-20" />
        <div className="glow-ambient-purple -bottom-20 -right-20" />
        
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> StudyFlow AI Engine Active
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
              </span>
            </div>
            
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Welcome back, <span className="liquid-gradient-text">{user.displayName || 'Scholar'}</span>! 👋
            </h1>
            <p className="text-xs md:text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-xl">
              You are on a <span className="font-bold text-amber-500">{user.streakDays || 1}-day streak</span>! Keep pushing towards your daily study goals with personalized AI assistance.
            </p>
          </div>

          <button
            onClick={() => setActiveTab('coach')}
            className="px-5 py-3 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-bold shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40 transition-all duration-300 flex items-center gap-2 shrink-0 group"
          >
            <Sparkles className="w-4 h-4 group-hover:rotate-12 transition-transform" />
            <span>Consult AI Study Coach</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>
      </div>

      {/* 4 Liquid Glass Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Metric 1: Daily Target Ring */}
        <div className="p-5 rounded-2xl glass-panel relative overflow-hidden border border-white/30 dark:border-white/10 hover:shadow-lg transition-all duration-300 group">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Daily Target
            </span>
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <Target className="w-4 h-4" />
            </div>
          </div>
          
          <div className="flex items-end justify-between">
            <div>
              <div className="text-2xl font-black text-slate-900 dark:text-white">
                {todayStudiedMinutes} <span className="text-xs font-medium text-slate-500 dark:text-slate-400">/ {user.dailyGoalMinutes}m</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {goalProgressPercent}% completed today
              </p>
            </div>

            <button
              onClick={() => setEditingGoal(true)}
              className="text-[11px] text-blue-600 dark:text-blue-400 font-bold hover:underline"
            >
              Edit Goal
            </button>
          </div>

          {/* Progress Bar */}
          <div className="w-full h-2 mt-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-blue-500 to-cyan-400 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${goalProgressPercent}%` }}
              transition={{ duration: 1 }}
            />
          </div>
        </div>

        {/* Metric 2: Streak */}
        <div className="p-5 rounded-2xl glass-panel relative overflow-hidden border border-white/30 dark:border-white/10 hover:shadow-lg transition-all duration-300 group">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Study Streak
            </span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
              <Flame className="w-4 h-4 fill-amber-500" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            {user.streakDays || 1} <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Days</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Consistent learning builds long-term recall!
          </p>
        </div>

        {/* Metric 3: Level & XP */}
        <div className="p-5 rounded-2xl glass-panel relative overflow-hidden border border-white/30 dark:border-white/10 hover:shadow-lg transition-all duration-300 group">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Level & XP
            </span>
            <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-500">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            Level {user.level || 1} <span className="text-xs font-medium text-slate-500 dark:text-slate-400">({user.xp || 0} XP)</span>
          </div>
          <div className="w-full h-2 mt-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${levelProgressPercent}%` }}
              transition={{ duration: 1 }}
            />
          </div>
        </div>

        {/* Metric 4: Total Hours Studied */}
        <div className="p-5 rounded-2xl glass-panel relative overflow-hidden border border-white/30 dark:border-white/10 hover:shadow-lg transition-all duration-300 group">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Hours
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-500">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            {((user.totalStudiedMinutes || 0) / 60).toFixed(1)} <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Hours</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Logged across focus sessions & quizzes
          </p>
        </div>

      </div>

      {/* Goal Edit Modal */}
      {editingGoal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md">
          <div className="p-6 rounded-2xl glass-panel w-full max-w-sm border border-white/30 dark:border-white/10">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">Set Daily Target (Minutes)</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Choose how many minutes you commit to studying every day.</p>
            <input
              type="number"
              value={newGoalInput}
              onChange={(e) => setNewGoalInput(Number(e.target.value))}
              className="w-full p-2.5 rounded-xl glass-input text-xs mb-4"
              min="10"
              max="600"
            />
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setEditingGoal(false)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveGoal}
                className="px-4 py-1.5 rounded-xl text-xs font-bold bg-blue-600 text-white shadow-md hover:bg-blue-700"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Launchpad & Hub */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left 2 Cols: Upcoming Tasks & Recent Focus Sessions */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Upcoming Priority Tasks */}
          <div className="p-6 rounded-3xl glass-panel border border-white/30 dark:border-white/10 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Study Schedule & Immediate Action Items
                </h3>
              </div>
              <button
                onClick={() => setActiveTab('planner')}
                className="text-xs text-blue-600 dark:text-blue-400 font-bold hover:underline flex items-center gap-1"
              >
                <span>View Full Planner</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            {tasks.length === 0 ? (
              <div className="text-center py-8 border border-dashed border-slate-300 dark:border-slate-800 rounded-2xl">
                <BookOpen className="w-8 h-8 mx-auto text-slate-400 mb-2" />
                <p className="text-xs text-slate-500 font-medium">No active tasks in your planner yet.</p>
                <button
                  onClick={() => setActiveTab('planner')}
                  className="mt-2 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Generate or Add Tasks
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {tasks.map((task) => (
                  <div
                    key={task.id}
                    className="p-3.5 rounded-2xl glass-pill flex items-center justify-between gap-3 border border-white/40 dark:border-white/5"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`p-1.5 rounded-lg ${task.completed ? 'bg-emerald-500/10 text-emerald-500' : 'bg-slate-200/60 dark:bg-slate-800 text-slate-400'}`}>
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                      <div>
                        <p className={`text-xs font-bold ${task.completed ? 'line-through text-slate-400' : 'text-slate-800 dark:text-white'}`}>
                          {task.title}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                          <span className="font-semibold text-blue-600 dark:text-blue-400">{task.subject}</span>
                          <span>•</span>
                          <span>{task.estimatedMinutes} mins</span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => setActiveTab('timer')}
                      className="px-3 py-1.5 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 font-bold text-[11px] transition-colors"
                    >
                      Start
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Focus Log */}
          <div className="p-6 rounded-3xl glass-panel border border-white/30 dark:border-white/10 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Recent Focus Logs
                </h3>
              </div>
              <button
                onClick={() => setActiveTab('timer')}
                className="text-xs text-emerald-600 dark:text-emerald-400 font-bold hover:underline flex items-center gap-1"
              >
                <span>Launch Timer</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            {recentSessions.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No completed study sessions recorded today.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {recentSessions.map((sess) => (
                  <div key={sess.id} className="p-3.5 rounded-2xl glass-pill border border-white/30 dark:border-white/5 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-slate-800 dark:text-white">{sess.subject}</p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 capitalize">{sess.type} Mode</p>
                    </div>
                    <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-xl">
                      +{sess.durationMinutes}m
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

        {/* Right Col: Quick AI Tool Launchers */}
        <div className="space-y-4">
          <div className="p-6 rounded-3xl glass-panel border border-white/30 dark:border-white/10 shadow-sm">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-500" /> AI Suite Launchpad
            </h3>

            <div className="space-y-3">
              <button
                onClick={() => setActiveTab('coach')}
                className="w-full p-3.5 rounded-2xl glass-pill hover:scale-[1.02] transition-all duration-200 text-left flex items-center gap-3 border border-blue-500/20 group"
              >
                <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 group-hover:scale-110 transition-transform">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-extrabold text-slate-900 dark:text-white">AI Study Coach</h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Ask questions, get exam tips & breakdowns</p>
                </div>
              </button>

              <button
                onClick={() => setActiveTab('notes')}
                className="w-full p-3.5 rounded-2xl glass-pill hover:scale-[1.02] transition-all duration-200 text-left flex items-center gap-3 border border-indigo-500/20 group"
              >
                <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 group-hover:scale-110 transition-transform">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-extrabold text-slate-900 dark:text-white">Smart Notes & Flashcards</h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Summarize material & generate study decks</p>
                </div>
              </button>

              <button
                onClick={() => setActiveTab('quiz')}
                className="w-full p-3.5 rounded-2xl glass-pill hover:scale-[1.02] transition-all duration-200 text-left flex items-center gap-3 border border-cyan-500/20 group"
              >
                <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 group-hover:scale-110 transition-transform">
                  <BrainCircuit className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-extrabold text-slate-900 dark:text-white">AI Quiz Studio</h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Test yourself with custom active recall quizes</p>
                </div>
              </button>

              <button
                onClick={() => setActiveTab('timer')}
                className="w-full p-3.5 rounded-2xl glass-pill hover:scale-[1.02] transition-all duration-200 text-left flex items-center gap-3 border border-emerald-500/20 group"
              >
                <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-extrabold text-slate-900 dark:text-white">Liquid Focus Engine</h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Pomodoro timer with ambient focus soundscapes</p>
                </div>
              </button>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
};
