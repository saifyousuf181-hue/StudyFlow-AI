import React, { useState, useRef, useEffect } from 'react';
import { 
  Bot, 
  Send, 
  Sparkles, 
  Volume2, 
  VolumeX, 
  PlusCircle, 
  Play, 
  RefreshCw, 
  User, 
  Zap,
  Check,
  BookOpen
} from 'lucide-react';
import { CoachMessage, ActiveTab, StudyPlanTask } from '../types';
import { useAuth } from '../context/AuthContext';
import { db, collection, addDoc, serverTimestamp } from '../lib/firebase';

interface AICoachProps {
  setActiveTab: (tab: ActiveTab) => void;
}

export const AICoach: React.FC<AICoachProps> = ({ setActiveTab }) => {
  const { user, addXp } = useAuth();
  const [activeSubject, setActiveSubject] = useState<string>('General Study');
  const [inputMessage, setInputMessage] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(false);
  const [addedActions, setAddedActions] = useState<Record<string, boolean>>({});

  const [messages, setMessages] = useState<CoachMessage[]>([
    {
      id: 'm1',
      sender: 'coach',
      text: `Hello ${user?.displayName || 'Scholar'}! I am your AI Study Coach. I can help you break down complex exam topics, create study routines, or master active recall strategies.\n\nWhat are you studying today?`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      suggestedActions: [
        {
          label: "Add '30-min Organic Chemistry Review' to Planner",
          actionType: 'add_task',
          payload: { title: '30-min Organic Chemistry Review', subject: 'Chemistry', estimatedMinutes: 30, priority: 'high' }
        }
      ]
    }
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const speakText = (text: string) => {
    if (!voiceEnabled || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.replace(/[*#]/g, ''));
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    window.speechSynthesis.speak(utterance);
  };

  const handleSendMessage = async (customText?: string) => {
    const textToSend = customText || inputMessage;
    if (!textToSend.trim() || loading) return;

    const userMsg: CoachMessage = {
      id: `msg_${Date.now()}`,
      sender: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!customText) setInputMessage('');
    setLoading(true);

    try {
      const response = await fetch('/api/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...messages, userMsg],
          userContext: {
            activeSubject,
            dailyGoalMinutes: user?.dailyGoalMinutes || 60,
            streakDays: user?.streakDays || 1
          }
        })
      });

      const data = await response.json();
      const botMsg: CoachMessage = {
        id: `msg_bot_${Date.now()}`,
        sender: 'coach',
        text: data.text || "I'm here to support your study goals!",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggestedActions: data.suggestedActions || []
      };

      setMessages((prev) => [...prev, botMsg]);
      speakText(botMsg.text);
      await addXp(15); // Award XP for interacting with AI coach!
    } catch (err) {
      console.error('Error talking to AI Coach:', err);
      setMessages((prev) => [
        ...prev,
        {
          id: `msg_err_${Date.now()}`,
          sender: 'coach',
          text: "I experienced a minor network interruption, but I am ready. Try re-sending your question!",
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleExecuteAction = async (actionKey: string, actionType: string, payload: any) => {
    if (addedActions[actionKey]) return;

    if (actionType === 'add_task') {
      try {
        if (user && !user.isGuest) {
          const tasksRef = collection(db, 'users', user.uid, 'plans');
          await addDoc(tasksRef, {
            userId: user.uid,
            title: payload.title || 'AI Recommended Task',
            subject: payload.subject || activeSubject,
            estimatedMinutes: payload.estimatedMinutes || 30,
            completed: false,
            dueDate: new Date().toISOString().split('T')[0],
            priority: payload.priority || 'medium',
            createdAt: serverTimestamp()
          });
        }
        setAddedActions((prev) => ({ ...prev, [actionKey]: true }));
        await addXp(20);
      } catch (e) {
        console.error('Error executing coach action:', e);
      }
    } else if (actionType === 'start_timer') {
      setActiveTab('timer');
    }
  };

  const subjects = ['General Study', 'Chemistry', 'Physics', 'Mathematics', 'Biology', 'Computer Science', 'Literature', 'History'];

  const quickPrompts = [
    "Explain Feynman Technique for hard topics",
    "Build a 3-day revision plan for exams",
    "How to overcome study burnout?",
    "Give me active recall strategies for memorization"
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-4 pb-12 animate-fade-in">
      
      {/* Top Header Card */}
      <div className="p-5 rounded-3xl glass-panel border border-white/40 dark:border-white/10 shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 p-0.5 shadow-md flex items-center justify-center text-white shrink-0">
            <Bot className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              AI Study Coach <span className="px-2 py-0.5 rounded-full text-[10px] bg-blue-500/10 text-blue-600 dark:text-blue-400 font-bold">Gemini Powered</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Active Focus Area: <span className="font-bold text-blue-600 dark:text-blue-400">{activeSubject}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          {/* Subject Switcher */}
          <select
            value={activeSubject}
            onChange={(e) => setActiveSubject(e.target.value)}
            className="px-3 py-1.5 rounded-xl glass-input text-xs font-semibold"
          >
            {subjects.map((sub) => (
              <option key={sub} value={sub} className="dark:bg-slate-900">
                {sub}
              </option>
            ))}
          </select>

          {/* Speech Audio Toggle */}
          <button
            onClick={() => setVoiceEnabled((prev) => !prev)}
            className={`p-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors border ${
              voiceEnabled
                ? 'bg-blue-500/20 text-blue-600 dark:text-blue-400 border-blue-500/30'
                : 'bg-slate-200/50 dark:bg-slate-800 text-slate-500 border-slate-300 dark:border-slate-700'
            }`}
            title="Toggle Speech Output"
          >
            {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Quick Prompt Chips */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {quickPrompts.map((prompt, idx) => (
          <button
            key={idx}
            onClick={() => handleSendMessage(prompt)}
            className="px-3 py-1.5 rounded-xl glass-pill text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 shrink-0 border border-white/30 dark:border-white/10 flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-500" />
            <span>{prompt}</span>
          </button>
        ))}
      </div>

      {/* Chat Messages Container */}
      <div className="p-4 md:p-6 rounded-3xl glass-panel border border-white/40 dark:border-white/10 shadow-lg min-h-[420px] max-h-[550px] overflow-y-auto space-y-4">
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';
          return (
            <div
              key={msg.id}
              className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
            >
              {!isUser && (
                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 text-white flex items-center justify-center shrink-0 shadow-sm mt-1">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div className={`max-w-[82%] space-y-2`}>
                <div
                  className={`p-4 rounded-2xl text-xs leading-relaxed ${
                    isUser
                      ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-br-xs shadow-md'
                      : 'glass-pill text-slate-800 dark:text-slate-100 rounded-bl-xs border border-white/40 dark:border-white/10'
                  }`}
                >
                  <p className="whitespace-pre-line">{msg.text}</p>
                  <span
                    className={`block mt-2 text-[10px] ${
                      isUser ? 'text-blue-100 text-right' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {msg.timestamp}
                  </span>
                </div>

                {/* Suggested Action Cards */}
                {msg.suggestedActions && msg.suggestedActions.length > 0 && (
                  <div className="space-y-1.5 pl-1">
                    {msg.suggestedActions.map((act, actIdx) => {
                      const actKey = `${msg.id}_act_${actIdx}`;
                      const isAdded = addedActions[actKey];
                      return (
                        <div
                          key={actIdx}
                          className="p-2.5 rounded-xl bg-blue-500/10 dark:bg-blue-400/10 border border-blue-500/20 flex items-center justify-between text-xs text-blue-700 dark:text-blue-300 font-medium"
                        >
                          <span className="flex items-center gap-1.5 truncate">
                            <Zap className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                            {act.label}
                          </span>
                          <button
                            onClick={() => handleExecuteAction(actKey, act.actionType, act.payload)}
                            disabled={isAdded}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 transition-colors ${
                              isAdded
                                ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                                : 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'
                            }`}
                          >
                            {isAdded ? (
                              <span className="flex items-center gap-1">
                                <Check className="w-3 h-3" /> Added (+20 XP)
                              </span>
                            ) : (
                              'Add to Planner'
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {isUser && (
                <div className="w-8 h-8 rounded-xl bg-slate-300 dark:bg-slate-700 text-slate-700 dark:text-white flex items-center justify-center shrink-0 shadow-sm mt-1">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          );
        })}

        {loading && (
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 text-white flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4 animate-spin" />
            </div>
            <div className="p-3.5 rounded-2xl glass-pill text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-blue-500 animate-pulse" />
              <span>Analyzing cognitive query & constructing response...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendMessage();
        }}
        className="flex items-center gap-2 p-2 rounded-2xl glass-panel border border-white/40 dark:border-white/10 shadow-lg"
      >
        <input
          type="text"
          value={inputMessage}
          onChange={(e) => setInputMessage(e.target.value)}
          placeholder={`Ask AI Coach about ${activeSubject}...`}
          className="flex-1 px-4 py-3 rounded-xl glass-input text-xs focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="submit"
          disabled={loading || !inputMessage.trim()}
          className="p-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-md disabled:opacity-50 transition-all"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>

    </div>
  );
};
