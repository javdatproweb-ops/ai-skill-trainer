import type {
  ClientPersonaId,
  DifficultyLevel,
  InterviewFormatId,
  SalesFormatId,
  SalesMethodologyId,
} from "@/lib/methodologies";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  preferredTrack: "sales" | "interview";
  adaptiveLevel: number; // 1 = junior, 2 = middle, 3 = senior
  streakDays: number;
  telegramChatId?: string | null;
}

export interface CriterionScore {
  name: string;
  score: number;
  comment: string;
}

export interface MethodologyStepCheck {
  code: string;
  title: string;
  status: "done" | "partial" | "missed";
  feedback: string;
}

export interface AnswerEvaluation {
  score: number; // 0..100
  verdict: string;
  argumentation: string;
  criteria: CriterionScore[];
  methodologyChecklist?: MethodologyStepCheck[];
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  improvedExample: string;
  followUpQuestion?: string;
}

export interface QuizOption {
  id: "A" | "B" | "C" | "D";
  text: string;
}

export interface SessionMessageItem {
  id: string;
  role: "assistant" | "user" | "evaluation" | "hint";
  content: string;
  inputMode?: "text" | "voice" | "quiz";
  quizOptions?: QuizOption[] | null;
  correctOptionId?: "A" | "B" | "C" | "D" | null;
  score?: number | null;
  evaluation?: AnswerEvaluation | null;
  topicTag?: string | null;
  needsReview?: boolean;
  createdAt: string;
}

export interface TrainingSessionDTO {
  id: string;
  track: "sales" | "interview";
  isExam: boolean;
  examDurationSec?: number | null;
  methodology?: SalesMethodologyId | null;
  businessSphere?: string | null;
  clientPersona?: ClientPersonaId | null;
  direction?: string | null;
  specialization?: string | null;
  difficulty: DifficultyLevel;
  format: SalesFormatId | InterviewFormatId | string;
  vacancyText?: string | null;
  status: "active" | "completed";
  totalScore?: number | null;
  questionsCount: number;
  currentStep: number;
  startedAt: string;
  completedAt?: string | null;
  summary?: {
    averageScore: number;
    keyStrengths: string[];
    growthZones: string[];
    nextDifficulty: DifficultyLevel;
    verdict: string;
  } | null;
  messages: SessionMessageItem[];
}

export interface CustomScenarioDTO {
  id: string;
  track: "sales" | "interview";
  title: string;
  methodology?: string | null;
  productName: string;
  productDescription: string;
  targetAudience: string;
  clientPersona: ClientPersonaId;
  customObjections: string;
  createdAt: string;
}

export interface LearningPlanModule {
  id: string;
  title: string;
  track: "sales" | "interview";
  targetSkill: string;
  format: string;
  difficulty: DifficultyLevel;
  rationale: string;
  estimatedMinutes: number;
  completed: boolean;
}

export interface LearningPlanDTO {
  id: string;
  title: string;
  goalSummary: string;
  focusSkills: string[];
  modules: LearningPlanModule[];
  updatedAt: string;
}

export interface DashboardAnalyticsDTO {
  user: UserProfile | null;
  kpis: {
    completedSessions: number;
    averageScore: number;
    streakDays: number;
    adaptiveDifficulty: DifficultyLevel;
    mistakesPending: number;
    examsPassed: number;
  };
  progressSeries: Array<{
    label: string;
    score: number;
    salesScore?: number;
    interviewScore?: number;
  }>;
  skillBreakdown: Array<{
    skill: string;
    track: "sales" | "interview";
    averageScore: number;
    attempts: number;
  }>;
  strengths: string[];
  weaknesses: string[];
  recentSessions: Array<{
    id: string;
    track: "sales" | "interview";
    title: string;
    format: string;
    difficulty: DifficultyLevel;
    score: number;
    isExam: boolean;
    startedAt: string;
  }>;
}
