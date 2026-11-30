import React, { useState, useEffect } from 'react';
import { 
  CalendarCheck, 
  Plus, 
  Sparkles, 
  CheckCircle2, 
  Circle, 
  Trash2, 
  Play, 
  Clock, 
  AlertCircle, 
  Filter, 
  Bot,
  Zap
} from 'lucide-react';
import { StudyPlanTask, ActiveTab } from '../types';
import { useAuth } from '../context/AuthContext';
import { db, collection, query, getDocs, addDoc, updateDoc, deleteDoc, doc, serverTimestamp, orderBy } from '../lib/firebase';

interface StudyPlannerProps {
  setActiveTab: (tab: ActiveTab) => void;
}

export const StudyPlanner: React.FC<StudyPlannerProps> = ({ setActiveTab }) => {
  const { user, addXp } = useAuth();
  const [tasks, setTasks] = useState<StudyPlanTask[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [filterSubject, setFilterSubject] = useState<string>('All');
  const [filterPriority, setFilterPriority] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<'All' | 'Active' | 'Completed'>('All');

  // Manual Add Modal State
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState<string>('');
  const [newSubject, setNewSubject] = useState<string>('General');
  const [newMins, setNewMins] = useState<number>(30);
  const [newPriority, setNewPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [newDueDate, setNewDueDate] = useState<string>(new Date().toISOString().split('T')[0]);

  // AI Schedule Generator Modal State
  const [showAiModal, setShowAiModal] = useState<boolean>(false);
  const [aiGoal, setAiGoal] = useState<string>('');
  const [aiTimeframe, setAiTimeframe] = useState<number>(3);
  const [aiGenerating, setAiGenerating] = useState<boolean>(false);
  const [generatedAiTasks, setGeneratedAiTasks] = useState<any[]>([]);

  // Fetch Tasks
  const fetchTasks = async () => {
    if (!user) return;
    setLoading(true);
    try {
      if (!user.isGuest) {
        const tasksRef = collection(db, 'users', user.uid, 'plans');
        const q = query(tasksRef, orderBy('createdAt', 'desc'));
        const snap = await getDocs(q);
        const loaded: StudyPlanTask[] = [];
        snap.forEach((d) => {
          loaded.push({ id: d.id, ...d.data() } as StudyPlanTask);
        });
        setTasks(loaded);
      } else {
        // Fallback guest tasks
        const local = localStorage.getItem('studyflow_guest_tasks');
        if (local) {
          setTasks(JSON.parse(local));
        } else {
          const defaultTasks: StudyPlanTask[] = [
            {
              id: 'gt1',
              userId: user.uid,
              title: 'Review Physics Thermodynamics Equations',
              subject: 'Physics',
              estimatedMinutes: 40,
              completed: false,
              dueDate: new Date().toISOString().split('T')[0],
              priority: 'high',
              createdAt: new Date().toISOString()
            },
            {
              id: 'gt2',
              userId: user.uid,
              title: 'Complete Computer Science Algorithms Problem Set',
              subject: 'CS',
              estimatedMinutes: 60,
              completed: true,
              dueDate: new Date().toISOString().split('T')[0],
              priority: 'medium',
              createdAt: new Date().toISOString()
            }
          ];
          setTasks(defaultTasks);
          localStorage.setItem('studyflow_guest_tasks', JSON.stringify(defaultTasks));
        }
      }
    } catch (err) {
      console.error('Error loading tasks:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, [user]);

  const saveGuestTasks = (updated: StudyPlanTask[]) => {
    setTasks(updated);
    if (user?.isGuest) {
      localStorage.setItem('studyflow_guest_tasks', JSON.stringify(updated));
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !user) return;

    const newTaskObj: Partial<StudyPlanTask> = {
      userId: user.uid,
      title: newTitle,
      subject: newSubject,
      estimatedMinutes: Number(newMins) || 30,
      completed: false,
      dueDate: newDueDate,
      priority: newPriority,
      createdAt: new Date().toISOString()
    };

    if (!user.isGuest) {
      const tasksRef = collection(db, 'users', user.uid, 'plans');
      const docRef = await addDoc(tasksRef, {
        ...newTaskObj,
        createdAt: serverTimestamp()
      });
      setTasks((prev) => [{ id: docRef.id, ...newTaskObj } as StudyPlanTask, ...prev]);
    } else {
      const updated = [{ id: `task_${Date.now()}`, ...newTaskObj } as StudyPlanTask, ...tasks];
      saveGuestTasks(updated);
    }

    setNewTitle('');
    setShowAddModal(false);
    await addXp(10);
  };

  const handleToggleTask = async (task: StudyPlanTask) => {
    const updatedStatus = !task.completed;
    const updatedList = tasks.map((t) => (t.id === task.id ? { ...t, completed: updatedStatus } : t));

    if (!user?.isGuest) {
      const taskRef = doc(db, 'users', user!.uid, 'plans', task.id);
      await updateDoc(taskRef, { completed: updatedStatus });
    }
    saveGuestTasks(updatedList);

    if (updatedStatus) {
      await addXp(20); // Award XP when completing a study task!
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    const updatedList = tasks.filter((t) => t.id !== taskId);
    if (!user?.isGuest) {
      const taskRef = doc(db, 'users', user!.uid, 'plans', taskId);
      await deleteDoc(taskRef);
    }
    saveGuestTasks(updatedList);
  };

  const handleGenerateAiPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiGoal.trim()) return;

    setAiGenerating(true);
    try {
      const response = await fetch('/api/planner/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goalText: aiGoal,
          timeframeDays: aiTimeframe,
          targetHoursPerDay: 2,
          subjects: ['General']
        })
      });

      const data = await response.json();
      setGeneratedAiTasks(data.tasks || []);
    } catch (err) {
      console.error('Error generating AI plan:', err);
    } finally {
      setAiGenerating(false);
    }
  };

  const handleAddAllAiTasks = async () => {
    if (!generatedAiTasks.length || !user) return;

    for (const t of generatedAiTasks) {
      const newTaskObj = {
        userId: user.uid,
        title: t.title,
        subject: t.subject || 'General',
        estimatedMinutes: t.estimatedMinutes || 30,
        completed: false,
        dueDate: t.dueDate || new Date().toISOString().split('T')[0],
        priority: t.priority || 'medium',
        createdAt: new Date().toISOString()
      };

      if (!user.isGuest) {
        const tasksRef = collection(db, 'users', user.uid, 'plans');
        await addDoc(tasksRef, {
          ...newTaskObj,
          createdAt: serverTimestamp()
        });
      }
    }

    await fetchTasks();
    setShowAiModal(false);
    setGeneratedAiTasks([]);
    setAiGoal('');
    await addXp(50); // Big bonus for creating AI breakdown!
  };

  // Filter Logic
  const filteredTasks = tasks.filter((t) => {
    if (filterSubject !== 'All' && t.subject !== filterSubject) return false;
    if (filterPriority !== 'All' && t.priority !== filterPriority.toLowerCase()) return false;
    if (filterStatus === 'Active' && t.completed) return false;
    if (filterStatus === 'Completed' && !t.completed) return false;
    return true;
  });

  const subjectsList = ['All', ...Array.from(new Set(tasks.map((t) => t.subject)))];

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12 animate-fade-in">
      
      {/* Header Bar */}
      <div className="p-6 rounded-3xl glass-panel border border-white/40 dark:border-white/10 shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <CalendarCheck className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            Smart Study Planner
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Organize tasks, optimize schedule breakdowns with AI, and track completion.
          </p>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <button
            onClick={() => setShowAiModal(true)}
            className="flex-1 md:flex-none px-4 py-2.5 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-blue-500/20"
          >
            <Sparkles className="w-4 h-4" />
            AI Breakdown Generator
          </button>

          <button
            onClick={() => setShowAddModal(true)}
            className="flex-1 md:flex-none px-4 py-2.5 rounded-2xl glass-pill hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-bold text-xs flex items-center justify-center gap-2 border border-white/40 dark:border-white/10"
          >
            <Plus className="w-4 h-4" />
            Add Task
          </button>
        </div>
      </div>

      {/* Filter Controls Bar */}
      <div className="p-4 rounded-2xl glass-panel border border-white/30 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-400" />
          <span className="font-bold text-slate-700 dark:text-slate-300">Filters:</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Status Filter */}
          <div className="flex items-center p-1 rounded-xl bg-slate-200/60 dark:bg-slate-800/60">
            {(['All', 'Active', 'Completed'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                  filterStatus === st
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {/* Subject Filter */}
          <select
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
            className="px-3 py-1.5 rounded-xl glass-input font-semibold"
          >
            {subjectsList.map((s) => (
              <option key={s} value={s} className="dark:bg-slate-900">
                {s === 'All' ? 'All Subjects' : s}
              </option>
            ))}
          </select>

          {/* Priority Filter */}
          <select
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
            className="px-3 py-1.5 rounded-xl glass-input font-semibold"
          >
            <option value="All" className="dark:bg-slate-900">All Priorities</option>
            <option value="high" className="dark:bg-slate-900">High Priority</option>
            <option value="medium" className="dark:bg-slate-900">Medium Priority</option>
            <option value="low" className="dark:bg-slate-900">Low Priority</option>
          </select>
        </div>
      </div>

      {/* Tasks List */}
      <div className="space-y-3">
        {filteredTasks.length === 0 ? (
          <div className="p-12 text-center rounded-3xl glass-panel border border-dashed border-slate-300 dark:border-slate-800">
            <CalendarCheck className="w-10 h-10 mx-auto text-slate-400 mb-2" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No study tasks match your filter.</p>
            <p className="text-xs text-slate-500 mt-1">Click "AI Breakdown Generator" to auto-create a full exam prep plan!</p>
          </div>
        ) : (
          filteredTasks.map((task) => {
            const isHigh = task.priority === 'high';
            const isMedium = task.priority === 'medium';
            return (
              <div
                key={task.id}
                className={`p-4 rounded-2xl glass-panel border transition-all duration-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  task.completed
                    ? 'opacity-60 bg-slate-100/40 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800'
                    : 'border-white/40 dark:border-white/10 hover:shadow-md'
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    onClick={() => handleToggleTask(task)}
                    className="mt-0.5 text-blue-600 dark:text-blue-400 hover:scale-110 transition-transform"
                  >
                    {task.completed ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 fill-emerald-500/20" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-400" />
                    )}
                  </button>

                  <div>
                    <h3 className={`text-sm font-bold ${task.completed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                      {task.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-bold text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded-md bg-blue-500/10">
                        {task.subject}
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {task.estimatedMinutes} mins
                      </span>
                      <span>•</span>
                      <span className={`px-2 py-0.5 rounded-md font-bold uppercase text-[10px] ${
                        isHigh ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' :
                        isMedium ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400' :
                        'bg-slate-500/10 text-slate-600 dark:text-slate-400'
                      }`}>
                        {task.priority} Priority
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <button
                    onClick={() => setActiveTab('timer')}
                    className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs"
                  >
                    <Play className="w-3.5 h-3.5 fill-white" /> Focus Timer
                  </button>

                  <button
                    onClick={() => handleDeleteTask(task.id)}
                    className="p-2 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-600 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Manual Task Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md">
          <div className="p-6 rounded-3xl glass-panel w-full max-w-md border border-white/40 dark:border-white/10">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-4">Add Study Task</h3>
            <form onSubmit={handleCreateTask} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-600 dark:text-slate-400 font-bold mb-1">Task Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Read Chapter 4 and solve practice questions"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full p-2.5 rounded-xl glass-input"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-600 dark:text-slate-400 font-bold mb-1">Subject</label>
                  <input
                    type="text"
                    value={newSubject}
                    onChange={(e) => setNewSubject(e.target.value)}
                    className="w-full p-2.5 rounded-xl glass-input"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 dark:text-slate-400 font-bold mb-1">Est. Minutes</label>
                  <input
                    type="number"
                    value={newMins}
                    onChange={(e) => setNewMins(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl glass-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-600 dark:text-slate-400 font-bold mb-1">Priority</label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as any)}
                    className="w-full p-2.5 rounded-xl glass-input"
                  >
                    <option value="high" className="dark:bg-slate-900">High</option>
                    <option value="medium" className="dark:bg-slate-900">Medium</option>
                    <option value="low" className="dark:bg-slate-900">Low</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 dark:text-slate-400 font-bold mb-1">Due Date</label>
                  <input
                    type="date"
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className="w-full p-2.5 rounded-xl glass-input"
                  />
                </div>
              </div>

              <div className="flex gap-2 justify-end pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-600 text-white font-bold shadow-md hover:bg-blue-700"
                >
                  Save Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* AI Schedule Generator Modal */}
      {showAiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md">
          <div className="p-6 rounded-3xl glass-panel w-full max-w-lg border border-white/40 dark:border-white/10 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-5 h-5 text-blue-500" />
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                AI Automated Schedule Optimizer
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Describe your exam or study objective, and Gemini will generate a prioritized task breakdown.
            </p>

            <form onSubmit={handleGenerateAiPlan} className="space-y-3 text-xs mb-4">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Study Objective / Exam</label>
                <textarea
                  rows={2}
                  required
                  placeholder="e.g. Midterm exam in Chemistry covering Kinetics, Chemical Equilibrium, and Acid-Base solutions"
                  value={aiGoal}
                  onChange={(e) => setAiGoal(e.target.value)}
                  className="w-full p-2.5 rounded-xl glass-input"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Days Until Target Date</label>
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={aiTimeframe}
                  onChange={(e) => setAiTimeframe(Number(e.target.value))}
                  className="w-full p-2.5 rounded-xl glass-input"
                />
              </div>

              <button
                type="submit"
                disabled={aiGenerating || !aiGoal.trim()}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold flex items-center justify-center gap-2 shadow-md hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50"
              >
                {aiGenerating ? (
                  <>
                    <Sparkles className="w-4 h-4 animate-spin" /> Generating Schedule...
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4" /> Optimize Schedule Breakdown
                  </>
                )}
              </button>
            </form>

            {/* Generated Tasks Preview */}
            {generatedAiTasks.length > 0 && (
              <div className="space-y-2 mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                <h4 className="text-xs font-bold text-slate-800 dark:text-white flex items-center justify-between">
                  <span>Generated Task Breakdown ({generatedAiTasks.length} tasks)</span>
                </h4>

                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {generatedAiTasks.map((gt, idx) => (
                    <div key={idx} className="p-2.5 rounded-xl glass-pill text-xs border border-white/30 dark:border-white/10">
                      <p className="font-bold text-slate-900 dark:text-white">{gt.title}</p>
                      <div className="flex gap-2 text-[10px] text-slate-500 mt-0.5">
                        <span className="text-blue-500 font-semibold">{gt.subject}</span>
                        <span>• {gt.estimatedMinutes} mins</span>
                        <span className="uppercase font-bold text-rose-500">{gt.priority}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2 justify-end pt-2">
                  <button
                    onClick={() => setGeneratedAiTasks([])}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Clear
                  </button>
                  <button
                    onClick={handleAddAllAiTasks}
                    className="px-4 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white shadow-md hover:bg-emerald-700 flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Add All to Planner (+50 XP)
                  </button>
                </div>
              </div>
            )}

            <div className="flex justify-end pt-3">
              <button
                onClick={() => setShowAiModal(false)}
                className="text-xs font-bold text-slate-400 hover:text-slate-600"
              >
                Close
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
