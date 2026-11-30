export type ActiveTab = 'dashboard' | 'coach' | 'planner' | 'notes' | 'quiz' | 'timer';

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  isGuest?: boolean;
  dailyGoalMinutes: number;
  streakDays: number;
  lastStudiedDate: string; // YYYY-MM-DD
  totalStudiedMinutes: number;
  level: number;
  xp: number;
  createdAt?: string;
}

export interface StudyPlanTask {
  id: string;
  userId: string;
  title: string;
  subject: string;
  estimatedMinutes: number;
  completed: boolean;
  dueDate: string; // YYYY-MM-DD
  priority: 'low' | 'medium' | 'high';
  notes?: string;
  createdAt: string;
  completedAt?: string;
}

export interface Flashcard {
  id: string;
  question: string;
  answer: string;
  hint?: string;
}

export interface StudyNote {
  id: string;
  userId: string;
  title: string;
  subject: string;
  rawContent: string;
  summary: string;
  keyPoints: string[];
  actionItems: string[];
  flashcards: Flashcard[];
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface QuizAttempt {
  id: string;
  score: number;
  total: number;
  percentage: number;
  timeSpentSeconds: number;
  takenAt: string;
}

export interface Quiz {
  id: string;
  userId: string;
  title: string;
  subject: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  questions: QuizQuestion[];
  attempts: QuizAttempt[];
  createdAt: string;
}

export interface StudySession {
  id: string;
  userId: string;
  subject: string;
  durationMinutes: number;
  type: 'pomodoro' | 'stopwatch' | 'quiz' | 'reading';
  completedAt: string; // ISO string
  notes?: string;
}

export interface CoachMessage {
  id: string;
  sender: 'user' | 'coach';
  text: string;
  timestamp: string;
  suggestedActions?: {
    label: string;
    actionType: 'add_task' | 'start_timer' | 'create_quiz';
    payload: Record<string, any>;
  }[];
}
