import React, { useState, useEffect } from 'react';
import { AuthProvider } from './context/AuthContext';
import { Header } from './components/Header';
import { Dashboard } from './components/Dashboard';
import { AICoach } from './components/AICoach';
import { StudyPlanner } from './components/StudyPlanner';
import { NotesSummarizer } from './components/NotesSummarizer';
import { QuizGenerator } from './components/QuizGenerator';
import { FocusTimer } from './components/FocusTimer';
import { AuthModal } from './components/AuthModal';
import { ActiveTab } from './types';

function MainContent() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [darkMode, setDarkMode] = useState<boolean>(true);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);

  // Apply dark mode class to root document element
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  return (
    <div className="min-h-screen transition-colors duration-300 relative selection:bg-blue-500/30 selection:text-blue-400">
      
      {/* Liquid Glass Background Light Orbs */}
      <div className="fixed top-0 left-1/4 w-96 h-96 bg-blue-500/10 dark:bg-blue-500/15 rounded-full blur-3xl pointer-events-none -z-10" />
      <div className="fixed bottom-0 right-1/4 w-96 h-96 bg-indigo-500/10 dark:bg-indigo-500/15 rounded-full blur-3xl pointer-events-none -z-10" />

      {/* Global Header */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        darkMode={darkMode}
        setDarkMode={setDarkMode}
        onOpenAuthModal={() => setAuthModalOpen(true)}
      />

      {/* Main Container View */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        {activeTab === 'dashboard' && <Dashboard setActiveTab={setActiveTab} />}
        {activeTab === 'coach' && <AICoach setActiveTab={setActiveTab} />}
        {activeTab === 'planner' && <StudyPlanner setActiveTab={setActiveTab} />}
        {activeTab === 'notes' && <NotesSummarizer setActiveTab={setActiveTab} />}
        {activeTab === 'quiz' && <QuizGenerator setActiveTab={setActiveTab} />}
        {activeTab === 'timer' && <FocusTimer setActiveTab={setActiveTab} />}
      </main>

      {/* Auth Modal */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />

    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainContent />
    </AuthProvider>
  );
}
