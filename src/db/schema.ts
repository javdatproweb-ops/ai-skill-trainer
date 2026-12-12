import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import type {
  AnswerEvaluation,
  LearningPlanModule,
  QuizOption,
  TrainingSessionDTO,
} from "@/types/trainer";

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  telegramChatId: text("telegram_chat_id").unique(),
  preferredTrack: text("preferred_track")
    .$type<"sales" | "interview">()
    .notNull()
    .default("sales"),
  adaptiveLevel: integer("adaptive_level").notNull().default(2),
  streakDays: integer("streak_days").notNull().default(1),
  lastPracticeAt: timestamp("last_practice_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const customScenarios = pgTable(
  "custom_scenarios",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    track: text("track").$type<"sales" | "interview">().notNull().default("sales"),
    title: text("title").notNull(),
    methodology: text("methodology"),
    productName: text("product_name").notNull(),
    productDescription: text("product_description").notNull(),
    targetAudience: text("target_audience").notNull(),
    clientPersona: text("client_persona").notNull().default("skeptical"),
    customObjections: text("custom_objections").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("custom_scenarios_user_idx").on(table.userId)]
);

export const resumeIntakes = pgTable(
  "resume_intakes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    shortCode: text("short_code").notNull().unique(),
    candidateName: text("candidate_name"),
    position: text("position").notNull(),
    matchPercentage: integer("match_percentage").notNull(),
    missingSkills: jsonb("missing_skills").$type<string[]>().notNull(),
    vacancyDescription: text("vacancy_description").notNull(),
    claimedByUserId: uuid("claimed_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("resume_intakes_code_idx").on(table.shortCode)]
);

export const trainingSessions = pgTable(
  "training_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    guestToken: text("guest_token"),
    telegramChatId: text("telegram_chat_id"),
    source: text("source").$type<"web" | "telegram">().notNull().default("web"),
    track: text("track").$type<"sales" | "interview">().notNull(),
    isExam: boolean("is_exam").notNull().default(false),
    examDurationSec: integer("exam_duration_sec"),
    methodology: text("methodology"),
    businessSphere: text("business_sphere"),
    clientPersona: text("client_persona"),
    direction: text("direction"),
    specialization: text("specialization"),
    difficulty: text("difficulty")
      .$type<"junior" | "middle" | "senior">()
      .notNull()
      .default("middle"),
    format: text("format").notNull(),
    vacancyText: text("vacancy_text"),
    scenarioId: uuid("scenario_id"),
    resumeIntakeId: uuid("resume_intake_id"),
    status: text("status")
      .$type<"active" | "completed">()
      .notNull()
      .default("active"),
    totalScore: integer("total_score"),
    questionsCount: integer("questions_count").notNull().default(3),
    currentStep: integer("current_step").notNull().default(1),
    summaryJson: jsonb("summary_json").$type<
      NonNullable<TrainingSessionDTO["summary"]>
    >(),
    startedAt: timestamp("started_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [
    index("training_sessions_user_idx").on(table.userId, table.startedAt),
    index("training_sessions_guest_idx").on(table.guestToken, table.startedAt),
    index("training_sessions_tg_idx").on(table.telegramChatId),
  ]
);

export const sessionMessages = pgTable(
  "session_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => trainingSessions.id, { onDelete: "cascade" }),
    role: text("role")
      .$type<"assistant" | "user" | "evaluation" | "hint">()
      .notNull(),
    content: text("content").notNull(),
    inputMode: text("input_mode")
      .$type<"text" | "voice" | "quiz">()
      .notNull()
      .default("text"),
    quizOptionsJson: jsonb("quiz_options_json").$type<QuizOption[]>(),
    correctOptionId: text("correct_option_id").$type<"A" | "B" | "C" | "D">(),
    score: integer("score"),
    evaluationJson: jsonb("evaluation_json").$type<AnswerEvaluation>(),
    topicTag: text("topic_tag"),
    needsReview: boolean("needs_review").notNull().default(false),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("session_messages_session_idx").on(table.sessionId, table.createdAt),
    index("session_messages_review_idx").on(table.needsReview),
  ]
);

export const learningPlans = pgTable(
  "learning_plans",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    guestToken: text("guest_token"),
    title: text("title").notNull(),
    goalSummary: text("goal_summary").notNull(),
    focusSkills: jsonb("focus_skills").$type<string[]>().notNull(),
    modulesJson: jsonb("modules_json").$type<LearningPlanModule[]>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("learning_plans_user_idx").on(table.userId)]
);

export interface TelegramDraftConfig {
  track?: "sales" | "interview";
  methodology?: string;
  specialization?: string;
  difficulty?: "junior" | "middle" | "senior";
  format?: string;
  clientPersona?: string;
  awaitingCustomTopic?: boolean;
  resumeCode?: string;
}

export const telegramSessions = pgTable("telegram_sessions", {
  chatId: text("chat_id").primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  menuState: text("menu_state").notNull().default("home"),
  draftConfigJson: jsonb("draft_config_json")
    .$type<TelegramDraftConfig>()
    .notNull()
    .default({}),
  activeSessionId: uuid("active_session_id"),
  lastBotMessageId: integer("last_bot_message_id"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
