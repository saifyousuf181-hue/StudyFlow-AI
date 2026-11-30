import React, { useState, useEffect } from 'react';
import { 
  BrainCircuit, 
  Sparkles, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Award, 
  RotateCcw, 
  Plus, 
  HelpCircle, 
  Zap, 
  Trophy,
  BookOpen
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { Quiz, QuizQuestion, QuizAttempt, ActiveTab } from '../types';
import { useAuth } from '../context/AuthContext';
import { db, collection, query, getDocs, addDoc, doc, serverTimestamp, orderBy } from '../lib/firebase';

interface QuizGeneratorProps {
  setActiveTab: (tab: ActiveTab) => void;
}

export const QuizGenerator: React.FC<QuizGeneratorProps> = ({ setActiveTab }) => {
  const { user, addXp } = useAuth();
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);

  // Generator Form Inputs
  const [topic, setTopic] = useState<string>('');
  const [subject, setSubject] = useState<string>('Biology');
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [rawText, setRawText] = useState<string>('');
  const [generating, setGenerating] = useState<boolean>(false);

  // Active Quiz Test Engine State
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState<number>(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [showExplanation, setShowExplanation] = useState<boolean>(false);
  const [quizFinished, setQuizFinished] = useState<boolean>(false);
  const [quizScore, setQuizScore] = useState<number>(0);
  const [startTime, setStartTime] = useState<number>(Date.now());

  // Fetch Quizzes
  const fetchQuizzes = async () => {
    if (!user) return;
    try {
      if (!user.isGuest) {
        const quizRef = collection(db, 'users', user.uid, 'quizzes');
        const q = query(quizRef, orderBy('createdAt', 'desc'));
        const snap = await getDocs(q);
        const loaded: Quiz[] = [];
        snap.forEach((d) => {
          loaded.push({ id: d.id, ...d.data() } as Quiz);
        });
        setQuizzes(loaded);
      } else {
        const local = localStorage.getItem('studyflow_guest_quizzes');
        if (local) {
          setQuizzes(JSON.parse(local));
        } else {
          // Default Sample Quiz
          const sampleQuiz: Quiz = {
            id: 'gq1',
            userId: user.uid,
            title: 'Cell Biology & Mitochondria',
            subject: 'Biology',
            difficulty: 'Medium',
            questions: [
              {
                id: 'q1',
                question: 'Which organelle is known as the powerhouse of the cell?',
                options: ['Nucleus', 'Mitochondria', 'Ribosome', 'Endoplasmic Reticulum'],
                correctIndex: 1,
                explanation: 'Mitochondria generate ATP via oxidative phosphorylation, earning the powerhouse designation.'
              },
              {
                id: 'q2',
                question: 'Where in the mitochondria does the Krebs cycle take place?',
                options: ['Outer Membrane', 'Inner Membrane Space', 'Matrix', 'Cristae'],
                correctIndex: 2,
                explanation: 'The mitochondrial matrix contains enzymes necessary for citric acid cycle steps.'
              },
              {
                id: 'q3',
                question: 'Which molecule serves as the primary electron acceptor in aerobic respiration?',
                options: ['Oxygen (O2)', 'Carbon Dioxide (CO2)', 'Glucose', 'Pyruvate'],
                correctIndex: 0,
                explanation: 'Oxygen acts as the final electron acceptor at the end of the electron transport chain, forming water.'
              }
            ],
            attempts: [],
            createdAt: new Date().toISOString()
          };
          setQuizzes([sampleQuiz]);
          localStorage.setItem('studyflow_guest_quizzes', JSON.stringify([sampleQuiz]));
        }
      }
    } catch (err) {
      console.error('Error fetching quizzes:', err);
    }
  };

  useEffect(() => {
    fetchQuizzes();
  }, [user]);

  const saveGuestQuizzes = (updated: Quiz[]) => {
    setQuizzes(updated);
    if (user?.isGuest) {
      localStorage.setItem('studyflow_guest_quizzes', JSON.stringify(updated));
    }
  };

  const handleGenerateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || generating) return;

    setGenerating(true);
    try {
      const response = await fetch('/api/quiz/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          subject,
          difficulty,
          questionCount,
          rawContent: rawText
        })
      });

      const data = await response.json();

      const newQuizObj: Quiz = {
        id: `quiz_${Date.now()}`,
        userId: user?.uid || 'guest',
        title: data.title || `${topic} Quiz`,
        subject: subject || 'General',
        difficulty,
        questions: data.questions || [],
        attempts: [],
        createdAt: new Date().toISOString()
      };

      if (user && !user.isGuest) {
        const quizRef = collection(db, 'users', user.uid, 'quizzes');
        const docRef = await addDoc(quizRef, {
          ...newQuizObj,
          createdAt: serverTimestamp()
        });
        newQuizObj.id = docRef.id;
      }

      const updated = [newQuizObj, ...quizzes];
      saveGuestQuizzes(updated);
      startQuizSession(newQuizObj);

      await addXp(40); // Award XP for quiz creation!
    } catch (err) {
      console.error('Error generating quiz:', err);
    } finally {
      setGenerating(false);
    }
  };

  const startQuizSession = (quiz: Quiz) => {
    setActiveQuiz(quiz);
    setCurrentQuestionIdx(0);
    setSelectedAnswers({});
    setShowExplanation(false);
    setQuizFinished(false);
    setQuizScore(0);
    setStartTime(Date.now());
  };

  const handleSelectOption = (questionIdx: number, optionIdx: number) => {
    if (selectedAnswers[questionIdx] !== undefined) return; // Answer locked
    setSelectedAnswers((prev) => ({ ...prev, [questionIdx]: optionIdx }));
    setShowExplanation(true);
  };

  const handleNextQuestion = () => {
    if (!activeQuiz) return;
    setShowExplanation(false);

    if (currentQuestionIdx < activeQuiz.questions.length - 1) {
      setCurrentQuestionIdx((prev) => prev + 1);
    } else {
      // Calculate final score
      let correctCount = 0;
      activeQuiz.questions.forEach((q, idx) => {
        if (selectedAnswers[idx] === q.correctIndex) {
          correctCount++;
        }
      });

      setQuizScore(correctCount);
      setQuizFinished(true);

      // Trigger Confetti Celebration if score >= 60%
      const percentage = Math.round((correctCount / activeQuiz.questions.length) * 100);
      if (percentage >= 60) {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 }
        });
      }

      addXp(correctCount * 15); // 15 XP per correct answer!
    }
  };

  const currentQuestion = activeQuiz?.questions[currentQuestionIdx];

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12 animate-fade-in">
      
      {/* Header Banner */}
      <div className="p-6 rounded-3xl glass-panel border border-white/40 dark:border-white/10 shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <BrainCircuit className="w-6 h-6 text-cyan-600 dark:text-cyan-400" />
            AI Quiz Studio & Practice Engine
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Generate multiple-choice quizzes with instant explanations to test active recall and strengthen neural retention.
          </p>
        </div>

        {quizzes.length > 0 && !activeQuiz && (
          <div className="flex items-center gap-2 overflow-x-auto max-w-full pb-1 no-scrollbar">
            {quizzes.map((q) => (
              <button
                key={q.id}
                onClick={() => startQuizSession(q)}
                className="px-3.5 py-2 rounded-xl glass-pill text-xs font-bold text-slate-800 dark:text-white hover:border-cyan-500/50 shrink-0 border border-white/30 dark:border-white/10 flex items-center gap-2"
              >
                <Zap className="w-3.5 h-3.5 text-cyan-500" />
                <span>{q.title}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column (5 cols): AI Quiz Builder Form */}
        <div className="lg:col-span-5 space-y-4">
          <div className="p-6 rounded-3xl glass-panel border border-white/40 dark:border-white/10 shadow-md">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white mb-3 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-500" /> Generate AI Practice Quiz
            </h3>

            <form onSubmit={handleGenerateQuiz} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-600 dark:text-slate-400 font-bold mb-1">Topic / Exam Goal</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Photosynthesis & Light Reactions"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full p-2.5 rounded-xl glass-input font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-600 dark:text-slate-400 font-bold mb-1">Subject</label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full p-2.5 rounded-xl glass-input font-medium"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 dark:text-slate-400 font-bold mb-1">Difficulty</label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as any)}
                    className="w-full p-2.5 rounded-xl glass-input font-medium"
                  >
                    <option value="Easy" className="dark:bg-slate-900">Easy</option>
                    <option value="Medium" className="dark:bg-slate-900">Medium</option>
                    <option value="Hard" className="dark:bg-slate-900">Hard</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-400 font-bold mb-1">Questions Count</label>
                <input
                  type="number"
                  min="3"
                  max="15"
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                  className="w-full p-2.5 rounded-xl glass-input font-medium"
                />
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-400 font-bold mb-1">Optional Source Text</label>
                <textarea
                  rows={4}
                  placeholder="Paste textbook notes or lecture slides for custom tailored questions..."
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  className="w-full p-2.5 rounded-xl glass-input font-medium resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={generating || !topic.trim()}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/25 transition-all disabled:opacity-50"
              >
                {generating ? (
                  <>
                    <Sparkles className="w-4 h-4 animate-spin" /> Synthesizing MCQs...
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4" /> Build Quiz (+40 XP)
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* Right Column (7 cols): Quiz Test Player / Results */}
        <div className="lg:col-span-7">
          {!activeQuiz ? (
            <div className="p-12 text-center rounded-3xl glass-panel border border-dashed border-slate-300 dark:border-slate-800">
              <BrainCircuit className="w-12 h-12 mx-auto text-slate-400 mb-3" />
              <h3 className="text-base font-extrabold text-slate-800 dark:text-white">Select or Build a Quiz</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                Select an existing quiz above or enter a topic on the left to start a timed practice test.
              </p>
            </div>
          ) : quizFinished ? (
            /* Results Screen */
            <div className="p-8 rounded-3xl glass-panel border border-white/40 dark:border-white/10 shadow-xl text-center space-y-6">
              <div className="w-16 h-16 mx-auto rounded-3xl bg-gradient-to-tr from-cyan-500 to-blue-600 text-white flex items-center justify-center shadow-lg shadow-cyan-500/30">
                <Trophy className="w-8 h-8" />
              </div>

              <div>
                <h3 className="text-xl font-black text-slate-900 dark:text-white">
                  Quiz Completed!
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{activeQuiz.title}</p>
              </div>

              <div className="p-6 rounded-2xl glass-pill max-w-xs mx-auto border border-white/30 dark:border-white/10">
                <div className="text-3xl font-black text-cyan-600 dark:text-cyan-400">
                  {quizScore} / {activeQuiz.questions.length}
                </div>
                <p className="text-xs font-bold text-slate-600 dark:text-slate-300 mt-1">
                  {Math.round((quizScore / activeQuiz.questions.length) * 100)}% Accuracy
                </p>
              </div>

              <div className="flex justify-center gap-3">
                <button
                  onClick={() => startQuizSession(activeQuiz)}
                  className="px-5 py-2.5 rounded-2xl bg-cyan-600 text-white font-bold text-xs flex items-center gap-2 shadow-md hover:bg-cyan-700"
                >
                  <RotateCcw className="w-4 h-4" /> Retake Quiz
                </button>
                <button
                  onClick={() => setActiveQuiz(null)}
                  className="px-5 py-2.5 rounded-2xl glass-pill font-bold text-xs hover:bg-slate-200 dark:hover:bg-slate-800"
                >
                  Back to List
                </button>
              </div>
            </div>
          ) : (
            /* Active Quiz Player Screen */
            <div className="p-6 md:p-8 rounded-3xl glass-panel border border-white/40 dark:border-white/10 shadow-xl space-y-6">
              
              {/* Quiz Header & Progress Bar */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                  <span>{activeQuiz.title}</span>
                  <span>Question {currentQuestionIdx + 1} of {activeQuiz.questions.length}</span>
                </div>

                <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 transition-all duration-300"
                    style={{ width: `${((currentQuestionIdx + 1) / activeQuiz.questions.length) * 100}%` }}
                  />
                </div>
              </div>

              {/* Question Box */}
              {currentQuestion && (
                <div className="space-y-4">
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white leading-snug">
                    {currentQuestion.question}
                  </h3>

                  {/* Options */}
                  <div className="space-y-2.5">
                    {currentQuestion.options.map((opt, optIdx) => {
                      const selected = selectedAnswers[currentQuestionIdx] === optIdx;
                      const isLocked = selectedAnswers[currentQuestionIdx] !== undefined;
                      const isCorrect = optIdx === currentQuestion.correctIndex;

                      let btnStyle = 'glass-pill text-slate-800 dark:text-white border-white/30 dark:border-white/10 hover:border-cyan-500/50';
                      if (isLocked) {
                        if (isCorrect) {
                          btnStyle = 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/40 font-bold';
                        } else if (selected) {
                          btnStyle = 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/40 font-bold';
                        }
                      }

                      return (
                        <button
                          key={optIdx}
                          onClick={() => handleSelectOption(currentQuestionIdx, optIdx)}
                          disabled={isLocked}
                          className={`w-full p-3.5 rounded-2xl text-left text-xs font-medium transition-all flex items-center justify-between border ${btnStyle}`}
                        >
                          <span>{opt}</span>
                          {isLocked && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
                          {isLocked && selected && !isCorrect && <XCircle className="w-4 h-4 text-rose-500 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  {/* Explanation Box */}
                  {showExplanation && (
                    <div className="p-4 rounded-2xl bg-cyan-500/10 dark:bg-cyan-400/10 border border-cyan-500/20 text-xs leading-relaxed space-y-1 animate-fade-in">
                      <p className="font-extrabold text-cyan-700 dark:text-cyan-300 flex items-center gap-1.5">
                        <HelpCircle className="w-4 h-4 text-cyan-500" /> Explanation:
                      </p>
                      <p className="text-slate-700 dark:text-slate-300">{currentQuestion.explanation}</p>
                    </div>
                  )}

                  {/* Next Button */}
                  {selectedAnswers[currentQuestionIdx] !== undefined && (
                    <button
                      onClick={handleNextQuestion}
                      className="w-full py-3 rounded-2xl bg-gradient-to-r from-cyan-600 to-blue-600 text-white font-bold text-xs shadow-md hover:from-cyan-700 hover:to-blue-700 transition-all"
                    >
                      {currentQuestionIdx < activeQuiz.questions.length - 1 ? 'Next Question →' : 'Finish Quiz & View Score'}
                    </button>
                  )}
                </div>
              )}

            </div>
          )}
        </div>

      </div>

    </div>
  );
};
