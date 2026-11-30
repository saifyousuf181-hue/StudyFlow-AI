import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '10mb' }));

  // Helper to initialize Google GenAI SDK
  const getGenAI = () => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn('GEMINI_API_KEY is not set. Gemini API calls will use fallback demo generator if available.');
      return null;
    }
    return new GoogleGenAI({ apiKey });
  };

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  // 1. AI Study Coach Endpoint
  app.post('/api/coach', async (req, res) => {
    try {
      const { messages, userContext } = req.body;
      const ai = getGenAI();

      if (!ai) {
        return res.json({
          text: "I am ready to help you excel! (Set GEMINI_API_KEY in secrets for custom live responses). What topic are we tackling today?",
          suggestedActions: [
            {
              label: "Create 30-min Study Sprint",
              actionType: "add_task",
              payload: { title: "30-min Focused Study Sprint", subject: userContext?.activeSubject || "General Study", estimatedMinutes: 30, priority: "high" }
            }
          ]
        });
      }

      const promptSystem = `You are StudyFlow AI Coach, an elite, highly encouraging academic performance mentor and cognitive learning specialist.
User Context:
- Active Subject: ${userContext?.activeSubject || 'General'}
- Daily Study Target: ${userContext?.dailyGoalMinutes || 60} mins
- Current Streak: ${userContext?.streakDays || 1} days

Provide concise, structured, highly actionable study advice, memorization techniques (Feynman, Spaced Repetition, Active Recall), or step-by-step breakdowns.
Keep formatting clean with bullet points and bold highlights.
Respond in clear JSON format with two fields:
1. "text": string (your markdown response)
2. "suggestedActions": optional array of objects { "label": string, "actionType": "add_task"|"start_timer"|"create_quiz", "payload": object }

Example JSON output structure:
{
  "text": "Here is a 3-step action plan for Chemistry...",
  "suggestedActions": [
    {
      "label": "Add 'Review Organic Reactions' to Planner",
      "actionType": "add_task",
      "payload": { "title": "Review Organic Reactions", "subject": "Chemistry", "estimatedMinutes": 25, "priority": "high" }
    }
  ]
}`;

      const conversationHistory = messages.map((m: any) => `${m.sender.toUpperCase()}: ${m.text}`).join('\n');
      const fullPrompt = `${promptSystem}\n\nCONVERSATION HISTORY:\n${conversationHistory}\n\nCOACH (respond in JSON with 'text' and 'suggestedActions'):`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: fullPrompt,
        config: {
          responseMimeType: 'application/json',
        }
      });

      const responseText = response.text || '{}';
      try {
        const parsed = JSON.parse(responseText);
        return res.json({
          text: parsed.text || responseText,
          suggestedActions: parsed.suggestedActions || []
        });
      } catch {
        return res.json({
          text: responseText,
          suggestedActions: []
        });
      }
    } catch (error: any) {
      console.error('Error in /api/coach:', error);
      res.status(500).json({ error: error.message || 'Failed to generate coach response' });
    }
  });

  // 2. AI Study Schedule & Plan Generator
  app.post('/api/planner/generate', async (req, res) => {
    try {
      const { goalText, timeframeDays, targetHoursPerDay, subjects } = req.body;
      const ai = getGenAI();

      if (!ai) {
        // Fallback schedule generator
        const fallbackTasks = [
          { title: `Core Concepts Review (${subjects?.[0] || 'Main Topic'})`, subject: subjects?.[0] || 'General', estimatedMinutes: 45, priority: 'high', dueDate: new Date().toISOString().split('T')[0] },
          { title: `Practice Problems & Active Recall`, subject: subjects?.[0] || 'General', estimatedMinutes: 30, priority: 'medium', dueDate: new Date().toISOString().split('T')[0] },
          { title: `Formula Sheet & Key Vocabulary Flashcards`, subject: subjects?.[0] || 'General', estimatedMinutes: 25, priority: 'low', dueDate: new Date(Date.now() + 86400000).toISOString().split('T')[0] },
        ];
        return res.json({ tasks: fallbackTasks });
      }

      const prompt = `You are StudyFlow AI Planner. Generate an optimized breakdown of study tasks for a student.
User Input:
- Study Goal: "${goalText}"
- Timeframe: ${timeframeDays || 3} days
- Target daily study time: ${targetHoursPerDay || 2} hours
- Key Subjects: ${Array.isArray(subjects) ? subjects.join(', ') : 'General'}

Return a JSON object with a single key "tasks", which is an array of tasks.
Each task object MUST have:
- "title": string (concise, clear action-oriented task name)
- "subject": string
- "estimatedMinutes": number (e.g. 20, 30, 45, 60)
- "priority": "high" | "medium" | "low"
- "dueDate": string (YYYY-MM-DD format starting from today: ${new Date().toISOString().split('T')[0]})
- "notes": string (brief tip or sub-steps)

Generate between 3 and 7 well-structured tasks.`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        }
      });

      const responseText = response.text || '{"tasks":[]}';
      const parsed = JSON.parse(responseText);
      return res.json({ tasks: parsed.tasks || [] });
    } catch (error: any) {
      console.error('Error in /api/planner/generate:', error);
      res.status(500).json({ error: error.message || 'Failed to generate study plan' });
    }
  });

  // 3. Notes Summarizer & Flashcards Endpoint
  app.post('/api/summarize', async (req, res) => {
    try {
      const { title, subject, rawContent } = req.body;
      const ai = getGenAI();

      if (!rawContent || rawContent.trim().length === 0) {
        return res.status(400).json({ error: 'Notes content cannot be empty' });
      }

      if (!ai) {
        // Fallback note summary
        return res.json({
          summary: `Executive Summary for "${title || 'Study Note'}": This material covers core concepts in ${subject || 'the selected topic'}. Focus on fundamental principles, definitions, and practical problem solving.`,
          keyPoints: [
            "Primary definition and core underlying theory",
            "Key formulas or procedural steps",
            "Important relationships and real-world applications",
            "Common exam pitfalls to avoid"
          ],
          actionItems: [
            "Review definitions for key terms",
            "Solve 3 practice problems without looking at solutions",
            "Self-test using generated flashcards"
          ],
          flashcards: [
            { id: 'fc1', question: `What is the primary concept of ${subject || 'this topic'}?`, answer: 'The foundational principle that governs system behaviors and principles.' },
            { id: 'fc2', question: 'How is this concept applied in exam problems?', answer: 'Identify key variables, apply standard equations, and state units clearly.' }
          ]
        });
      }

      const prompt = `You are StudyFlow AI Note Processor.
Analyze the following raw study text for Title: "${title || 'Note'}" under Subject: "${subject || 'General'}".

Raw Text:
"""
${rawContent}
"""

Return a clean, structured JSON object with these exact keys:
1. "summary": string (A concise 3-5 sentence executive summary of the core thesis and conclusions)
2. "keyPoints": array of strings (4-7 bullet points summarizing key principles, definitions, or facts)
3. "actionItems": array of strings (3-5 specific study or revision tasks recommended for mastery)
4. "flashcards": array of objects { "id": string, "question": string, "answer": string, "hint": string (optional) } (3 to 6 flashcard Q&A pairs for active recall practice)`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        }
      });

      const parsed = JSON.parse(response.text || '{}');
      return res.json({
        summary: parsed.summary || 'Summary generated.',
        keyPoints: parsed.keyPoints || [],
        actionItems: parsed.actionItems || [],
        flashcards: parsed.flashcards || []
      });
    } catch (error: any) {
      console.error('Error in /api/summarize:', error);
      res.status(500).json({ error: error.message || 'Failed to summarize notes' });
    }
  });

  // 4. AI Quiz Generator Endpoint
  app.post('/api/quiz/generate', async (req, res) => {
    try {
      const { topic, subject, difficulty, questionCount, rawContent } = req.body;
      const ai = getGenAI();

      const numQuestions = Math.min(Math.max(Number(questionCount) || 5, 3), 15);
      const diffLevel = difficulty || 'Medium';

      if (!ai) {
        // Fallback quiz
        const sampleQuestions = [
          {
            id: 'q1',
            question: `What is a fundamental rule when studying ${subject || topic || 'this subject'}?`,
            options: [
              "Active recall and spaced repetition yield long-term retention",
              "Passive re-reading is the single most effective method",
              "Cramming 10 hours before the exam guarantees top scores",
              "Ignoring practice problems and focusing only on text formatting"
            ],
            correctIndex: 0,
            explanation: "Cognitive science shows active retrieval and distributed practice lead to durable neural connections."
          },
          {
            id: 'q2',
            question: `In ${subject || topic || 'this topic'}, which concept connects core principles with practical application?`,
            options: [
              "Systematic problem breakdown and units verification",
              "Memorizing answers without understanding steps",
              "Skimming chapter titles",
              "Avoiding practice quizzes"
            ],
            correctIndex: 0,
            explanation: "Breaking complex problems into step-by-step components ensures systematic problem solving."
          },
          {
            id: 'q3',
            question: "Why is self-testing superior to passive reading?",
            options: [
              "It forces the brain to retrieve information, strengthening memory pathways",
              "It takes less time than looking at a page",
              "It avoids cognitive load",
              "It requires no focus"
            ],
            correctIndex: 0,
            explanation: "Retrieval practice builds stronger memory traces than passive recognition."
          }
        ];
        return res.json({
          title: `${topic || subject || 'Study'} Master Quiz`,
          subject: subject || 'General',
          difficulty: diffLevel,
          questions: sampleQuestions.slice(0, numQuestions)
        });
      }

      const prompt = `You are StudyFlow AI Quiz Generator.
Create a high-quality practice quiz.
Topic / Title: "${topic || subject || 'General Knowledge'}"
Subject: "${subject || 'General'}"
Difficulty: "${diffLevel}"
Number of questions: ${numQuestions}
${rawContent ? `Context Material:\n"""\n${rawContent}\n"""` : ''}

Generate a JSON object with:
- "title": string
- "subject": string
- "difficulty": "${diffLevel}"
- "questions": array of ${numQuestions} objects, each with:
  - "id": string (unique e.g. "q1", "q2")
  - "question": string (clear, unambiguous question)
  - "options": array of 4 strings (1 correct answer and 3 plausible distractors)
  - "correctIndex": number (0, 1, 2, or 3 representing the index of the correct option)
  - "explanation": string (insightful, educational breakdown of why the option is correct and why common mistakes occur)`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        }
      });

      const parsed = JSON.parse(response.text || '{}');
      return res.json({
        title: parsed.title || `${topic || 'Practice'} Quiz`,
        subject: parsed.subject || subject || 'General',
        difficulty: parsed.difficulty || diffLevel,
        questions: parsed.questions || []
      });
    } catch (error: any) {
      console.error('Error in /api/quiz/generate:', error);
      res.status(500).json({ error: error.message || 'Failed to generate quiz' });
    }
  });

  // Vite middleware for development vs static serve for production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StudyFlow AI Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
