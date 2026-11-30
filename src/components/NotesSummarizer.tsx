import React, { useState, useEffect } from 'react';
import { 
  BookOpenCheck, 
  Sparkles, 
  FileText, 
  Layers, 
  CheckCircle2, 
  RotateCw, 
  ChevronLeft, 
  ChevronRight, 
  Save, 
  Trash2, 
  Lightbulb, 
  HelpCircle,
  Zap,
  BookOpen
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { StudyNote, Flashcard, ActiveTab } from '../types';
import { useAuth } from '../context/AuthContext';
import { db, collection, query, getDocs, addDoc, deleteDoc, doc, serverTimestamp, orderBy } from '../lib/firebase';

interface NotesSummarizerProps {
  setActiveTab: (tab: ActiveTab) => void;
}

export const NotesSummarizer: React.FC<NotesSummarizerProps> = ({ setActiveTab }) => {
  const { user, addXp } = useAuth();
  const [savedNotes, setSavedNotes] = useState<StudyNote[]>([]);
  const [activeNote, setActiveNote] = useState<StudyNote | null>(null);

  // Form Inputs
  const [title, setTitle] = useState<string>('');
  const [subject, setSubject] = useState<string>('Biology');
  const [rawContent, setRawContent] = useState<string>('');
  const [processing, setProcessing] = useState<boolean>(false);

  // Flashcard Carousel State
  const [currentCardIndex, setCurrentCardIndex] = useState<number>(0);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [showHint, setShowHint] = useState<boolean>(false);

  // Fetch Saved Notes
  const fetchNotes = async () => {
    if (!user) return;
    try {
      if (!user.isGuest) {
        const notesRef = collection(db, 'users', user.uid, 'notes');
        const q = query(notesRef, orderBy('createdAt', 'desc'));
        const snap = await getDocs(q);
        const loaded: StudyNote[] = [];
        snap.forEach((d) => {
          loaded.push({ id: d.id, ...d.data() } as StudyNote);
        });
        setSavedNotes(loaded);
      } else {
        const local = localStorage.getItem('studyflow_guest_notes');
        if (local) {
          setSavedNotes(JSON.parse(local));
        } else {
          // Default sample note
          const sample: StudyNote = {
            id: 'gn1',
            userId: user.uid,
            title: 'Cellular Respiration & ATP Production',
            subject: 'Biology',
            rawContent: 'Cellular respiration is a set of metabolic reactions that take place in the cells of organisms to convert biochemical energy from nutrients into ATP...',
            summary: 'Cellular respiration converts glucose into usable cellular energy (ATP) through glycolysis, the Krebs cycle, and oxidative phosphorylation. It is essential for eukaryotic metabolic homeostasis.',
            keyPoints: [
              'Glycolysis occurs in the cytoplasm and breaks down glucose into pyruvate',
              'The Krebs Cycle occurs in the mitochondrial matrix generating NADH and FADH2',
              'Oxidative Phosphorylation uses the electron transport chain to generate ~32 ATP molecules'
            ],
            actionItems: [
              'Memorize the enzyme catalysts involved in glycolysis',
              'Draw the electron transport chain diagram',
              'Practice flashcard review set'
            ],
            flashcards: [
              { id: 'fc1', question: 'Where does Glycolysis occur in the cell?', answer: 'In the cytoplasm (cytosol).', hint: 'Outside the mitochondria' },
              { id: 'fc2', question: 'What is the primary energy currency produced?', answer: 'ATP (Adenosine Triphosphate).', hint: '3-letter abbreviation' },
              { id: 'fc3', question: 'How many net ATP are produced during oxidative phosphorylation?', answer: 'Approximately 28-32 ATP molecules per glucose molecule.', hint: 'Around thirty' }
            ],
            tags: ['Biology', 'Cells', 'ATP'],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };
          setSavedNotes([sample]);
          setActiveNote(sample);
          localStorage.setItem('studyflow_guest_notes', JSON.stringify([sample]));
        }
      }
    } catch (err) {
      console.error('Error fetching notes:', err);
    }
  };

  useEffect(() => {
    fetchNotes();
  }, [user]);

  const saveGuestNotes = (updated: StudyNote[]) => {
    setSavedNotes(updated);
    if (user?.isGuest) {
      localStorage.setItem('studyflow_guest_notes', JSON.stringify(updated));
    }
  };

  const handleSummarize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawContent.trim() || processing) return;

    setProcessing(true);
    try {
      const response = await fetch('/api/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title || 'Untitled Study Note',
          subject: subject || 'General',
          rawContent
        })
      });

      const data = await response.json();

      const newNoteObj: StudyNote = {
        id: `note_${Date.now()}`,
        userId: user?.uid || 'guest',
        title: title || `${subject} Notes`,
        subject: subject || 'General',
        rawContent,
        summary: data.summary,
        keyPoints: data.keyPoints || [],
        actionItems: data.actionItems || [],
        flashcards: data.flashcards || [],
        tags: [subject],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      if (user && !user.isGuest) {
        const notesRef = collection(db, 'users', user.uid, 'notes');
        const docRef = await addDoc(notesRef, {
          ...newNoteObj,
          createdAt: serverTimestamp()
        });
        newNoteObj.id = docRef.id;
      }

      const updatedNotes = [newNoteObj, ...savedNotes];
      saveGuestNotes(updatedNotes);
      setActiveNote(newNoteObj);
      setCurrentCardIndex(0);
      setIsFlipped(false);
      setShowHint(false);

      await addXp(35); // Award XP for note processing!
    } catch (err) {
      console.error('Error summarizing note:', err);
    } finally {
      setProcessing(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    const updated = savedNotes.filter((n) => n.id !== noteId);
    if (user && !user.isGuest) {
      const docRef = doc(db, 'users', user.uid, 'notes', noteId);
      await deleteDoc(docRef);
    }
    saveGuestNotes(updated);
    if (activeNote?.id === noteId) {
      setActiveNote(updated[0] || null);
    }
  };

  const currentFlashcard = activeNote?.flashcards?.[currentCardIndex];

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12 animate-fade-in">
      
      {/* Top Banner */}
      <div className="p-6 rounded-3xl glass-panel border border-white/40 dark:border-white/10 shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpenCheck className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
            Smart Notes & Flashcard Generator
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Transform raw lectures and textbook excerpts into structured summaries, key takeaways, and flashcard review decks.
          </p>
        </div>

        {savedNotes.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto max-w-full pb-1 no-scrollbar">
            {savedNotes.map((note) => (
              <button
                key={note.id}
                onClick={() => {
                  setActiveNote(note);
                  setCurrentCardIndex(0);
                  setIsFlipped(false);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all ${
                  activeNote?.id === note.id
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'glass-pill text-slate-700 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                {note.title}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column (5 cols): Input & Summarizer */}
        <div className="lg:col-span-5 space-y-4">
          <div className="p-6 rounded-3xl glass-panel border border-white/40 dark:border-white/10 shadow-md">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white mb-3 flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-500" /> Input Study Notes
            </h3>

            <form onSubmit={handleSummarize} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-600 dark:text-slate-400 font-bold mb-1">Title</label>
                <input
                  type="text"
                  placeholder="e.g. Quantum Physics Principles"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full p-2.5 rounded-xl glass-input font-medium"
                />
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-400 font-bold mb-1">Subject</label>
                <input
                  type="text"
                  placeholder="e.g. Physics"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full p-2.5 rounded-xl glass-input font-medium"
                />
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-400 font-bold mb-1">Raw Content / Text</label>
                <textarea
                  rows={8}
                  required
                  placeholder="Paste lecture notes, textbook excerpts, or discussion threads here..."
                  value={rawContent}
                  onChange={(e) => setRawContent(e.target.value)}
                  className="w-full p-3 rounded-xl glass-input font-medium resize-none leading-relaxed"
                />
              </div>

              <button
                type="submit"
                disabled={processing || !rawContent.trim()}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/25 transition-all disabled:opacity-50"
              >
                {processing ? (
                  <>
                    <Sparkles className="w-4 h-4 animate-spin" /> Distilling & Generating Flashcards...
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4" /> Summarize & Build Study Kit (+35 XP)
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* Right Column (7 cols): Processed Study Kit Output */}
        <div className="lg:col-span-7 space-y-6">
          {!activeNote ? (
            <div className="p-12 text-center rounded-3xl glass-panel border border-dashed border-slate-300 dark:border-slate-800">
              <BookOpen className="w-12 h-12 mx-auto text-slate-400 mb-3" />
              <h3 className="text-base font-extrabold text-slate-800 dark:text-white">No Note Active</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                Paste your notes on the left and click "Summarize" to generate an executive summary and active recall flashcards.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              
              {/* Executive Summary Card */}
              <div className="p-6 rounded-3xl glass-panel border border-white/40 dark:border-white/10 shadow-md space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 uppercase">
                      {activeNote.subject}
                    </span>
                    <h3 className="text-lg font-black text-slate-900 dark:text-white mt-1">
                      {activeNote.title}
                    </h3>
                  </div>

                  <button
                    onClick={() => handleDeleteNote(activeNote.id)}
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                    title="Delete Note"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div>
                  <h4 className="text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-500" /> Executive Summary
                  </h4>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 bg-white/40 dark:bg-slate-900/40 p-3.5 rounded-2xl border border-white/30 dark:border-white/5">
                    {activeNote.summary}
                  </p>
                </div>

                {/* Key Takeaways */}
                {activeNote.keyPoints && activeNote.keyPoints.length > 0 && (
                  <div>
                    <h4 className="text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-2 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Core Principles
                    </h4>
                    <ul className="space-y-1.5 pl-1 text-xs">
                      {activeNote.keyPoints.map((point, pIdx) => (
                        <li key={pIdx} className="flex items-start gap-2 text-slate-600 dark:text-slate-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Interactive Flashcards Carousel Player */}
              {activeNote.flashcards && activeNote.flashcards.length > 0 && (
                <div className="p-6 rounded-3xl glass-panel border border-white/40 dark:border-white/10 shadow-lg space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Layers className="w-4 h-4 text-purple-500" />
                      <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        Flashcard Review Carousel
                      </h4>
                    </div>
                    <span className="text-xs font-bold text-slate-500">
                      Card {currentCardIndex + 1} of {activeNote.flashcards.length}
                    </span>
                  </div>

                  {/* 3D Flip Flashcard */}
                  {currentFlashcard && (
                    <div className="relative perspective-1000 min-h-[180px]">
                      <motion.div
                        className="w-full min-h-[180px] p-6 rounded-2xl glass-panel cursor-pointer flex flex-col items-center justify-center text-center border-2 border-indigo-500/20 hover:border-indigo-500/40 transition-all shadow-md bg-gradient-to-tr from-white/80 via-white/50 to-indigo-50/50 dark:from-slate-900/80 dark:via-slate-900/50 dark:to-indigo-950/30"
                        onClick={() => setIsFlipped(!isFlipped)}
                        animate={{ rotateY: isFlipped ? 180 : 0 }}
                        transition={{ duration: 0.4 }}
                      >
                        <div className={isFlipped ? 'hidden' : 'block'}>
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 mb-3 inline-block">
                            QUESTION
                          </span>
                          <p className="text-sm font-bold text-slate-900 dark:text-white">
                            {currentFlashcard.question}
                          </p>
                          <p className="text-[10px] text-slate-400 mt-4 flex items-center justify-center gap-1">
                            <RotateCw className="w-3 h-3" /> Click card to flip answer
                          </p>
                        </div>

                        <div className={isFlipped ? 'block rotate-180' : 'hidden'}>
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 mb-3 inline-block">
                            ANSWER
                          </span>
                          <p className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400">
                            {currentFlashcard.answer}
                          </p>
                        </div>
                      </motion.div>
                    </div>
                  )}

                  {/* Hint Reveal */}
                  {currentFlashcard?.hint && (
                    <div className="text-center">
                      <button
                        onClick={() => setShowHint(!showHint)}
                        className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 hover:underline inline-flex items-center gap-1"
                      >
                        <Lightbulb className="w-3.5 h-3.5" />
                        {showHint ? `Hint: ${currentFlashcard.hint}` : 'Show Hint'}
                      </button>
                    </div>
                  )}

                  {/* Carousel Nav Controls */}
                  <div className="flex items-center justify-between pt-2">
                    <button
                      onClick={() => {
                        setCurrentCardIndex((prev) => Math.max(prev - 1, 0));
                        setIsFlipped(false);
                        setShowHint(false);
                      }}
                      disabled={currentCardIndex === 0}
                      className="px-3 py-1.5 rounded-xl glass-pill text-xs font-bold disabled:opacity-30 flex items-center gap-1"
                    >
                      <ChevronLeft className="w-4 h-4" /> Previous
                    </button>

                    <div className="flex items-center gap-1">
                      {activeNote.flashcards.map((_, idx) => (
                        <span
                          key={idx}
                          className={`w-2 h-2 rounded-full transition-all ${
                            idx === currentCardIndex ? 'w-4 bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
                          }`}
                        />
                      ))}
                    </div>

                    <button
                      onClick={() => {
                        setCurrentCardIndex((prev) => Math.min(prev + 1, activeNote.flashcards.length - 1));
                        setIsFlipped(false);
                        setShowHint(false);
                      }}
                      disabled={currentCardIndex === activeNote.flashcards.length - 1}
                      className="px-3 py-1.5 rounded-xl glass-pill text-xs font-bold disabled:opacity-30 flex items-center gap-1"
                    >
                      Next <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                </div>
              )}

            </div>
          )}
        </div>

      </div>

    </div>
  );
};
