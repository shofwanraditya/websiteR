-- CreateEnum
CREATE TYPE "Role" AS ENUM ('PRAKTIKAN', 'ASISTEN', 'ADMIN');

-- CreateEnum
CREATE TYPE "LatePolicy" AS ENUM ('LOCK', 'ALLOW_LATE');

-- CreateEnum
CREATE TYPE "SubmissionKind" AS ENUM ('FILE', 'GITHUB');

-- CreateEnum
CREATE TYPE "ShowResult" AS ENUM ('NEVER', 'AFTER_SUBMIT', 'AFTER_CLOSE');

-- CreateEnum
CREATE TYPE "QuestionType" AS ENUM ('MCQ', 'SHORT', 'CODE');

-- CreateEnum
CREATE TYPE "MatchMode" AS ENUM ('EXACT', 'TRIM_CASE_INSENSITIVE', 'IGNORE_WHITESPACE', 'REGEX');

-- CreateEnum
CREATE TYPE "ExamStatus" AS ENUM ('IN_PROGRESS', 'SUSPENDED', 'SUBMITTED', 'EXPIRED', 'FLAGGED_DISQUALIFIED');

-- CreateEnum
CREATE TYPE "SubmitReason" AS ENUM ('MANUAL', 'TIMEOUT', 'VIOLATION_LIMIT', 'ADMIN');

-- CreateEnum
CREATE TYPE "ProctorEventType" AS ENUM ('SCREEN_SHARE_STOPPED', 'TAB_HIDDEN', 'WINDOW_BLUR', 'FULLSCREEN_EXIT', 'COPY', 'PASTE', 'CUT', 'CONTEXT_MENU', 'DEVTOOLS_SHORTCUT', 'WRONG_DISPLAY_SURFACE', 'SESSION_STARTED', 'SCREEN_SHARE_RESUMED', 'FULLSCREEN_ENTER', 'HEARTBEAT_LOST', 'FORCE_SUBMIT', 'ADMIN_RESET');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "nim" VARCHAR(20),
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_sessions" (
    "id" CHAR(64) NOT NULL,
    "user_id" UUID NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip" VARCHAR(64),
    "user_agent" VARCHAR(512),

    CONSTRAINT "auth_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "login_attempts" (
    "id" UUID NOT NULL,
    "identifier" VARCHAR(255) NOT NULL,
    "ip" VARCHAR(64),
    "success" BOOLEAN NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "login_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shifts" (
    "id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" TEXT NOT NULL,
    "day_of_week" SMALLINT NOT NULL,
    "start_time" TIME(0) NOT NULL,
    "end_time" TIME(0) NOT NULL,
    "room" TEXT NOT NULL,
    "academic_period" VARCHAR(16) NOT NULL,

    CONSTRAINT "shifts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shift_enrollments" (
    "user_id" UUID NOT NULL,
    "academic_period" VARCHAR(16) NOT NULL,
    "shift_id" UUID NOT NULL,

    CONSTRAINT "shift_enrollments_pkey" PRIMARY KEY ("user_id","academic_period")
);

-- CreateTable
CREATE TABLE "shift_assistants" (
    "shift_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,

    CONSTRAINT "shift_assistants_pkey" PRIMARY KEY ("shift_id","user_id")
);

-- CreateTable
CREATE TABLE "announcements" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "shift_id" UUID,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "published_at" TIMESTAMPTZ(6),
    "author_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "announcements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "files" (
    "id" UUID NOT NULL,
    "storage_key" VARCHAR(128) NOT NULL,
    "original_name" VARCHAR(255) NOT NULL,
    "mime" VARCHAR(127) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "sha256" CHAR(64) NOT NULL,
    "uploaded_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "modules" (
    "id" UUID NOT NULL,
    "order_no" SMALLINT NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "material_file_id" UUID,
    "open_at" TIMESTAMPTZ(6) NOT NULL,
    "deadline_at" TIMESTAMPTZ(6) NOT NULL,
    "late_policy" "LatePolicy" NOT NULL DEFAULT 'LOCK',
    "late_until" TIMESTAMPTZ(6),
    "ta_allow_file" BOOLEAN NOT NULL DEFAULT true,
    "ta_allow_github" BOOLEAN NOT NULL DEFAULT true,
    "ta_max_size_mb" SMALLINT NOT NULL DEFAULT 20,
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "academic_period" VARCHAR(16) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "modules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ta_submissions" (
    "id" UUID NOT NULL,
    "module_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "kind" "SubmissionKind" NOT NULL,
    "file_id" UUID,
    "github_url" VARCHAR(512),
    "submitted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_late" BOOLEAN NOT NULL DEFAULT false,
    "revision" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "ta_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ta_grades" (
    "submission_id" UUID NOT NULL,
    "score" SMALLINT NOT NULL,
    "feedback" TEXT NOT NULL DEFAULT '',
    "graded_by" UUID NOT NULL,
    "graded_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ta_grades_pkey" PRIMARY KEY ("submission_id")
);

-- CreateTable
CREATE TABLE "tests" (
    "id" UUID NOT NULL,
    "module_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "duration_minutes" SMALLINT NOT NULL,
    "max_violations" SMALLINT NOT NULL DEFAULT 3,
    "shuffle_questions" BOOLEAN NOT NULL DEFAULT true,
    "shuffle_options" BOOLEAN NOT NULL DEFAULT true,
    "question_count" SMALLINT,
    "show_result" "ShowResult" NOT NULL DEFAULT 'AFTER_CLOSE',
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_windows" (
    "id" UUID NOT NULL,
    "test_id" UUID NOT NULL,
    "shift_id" UUID NOT NULL,
    "open_at" TIMESTAMPTZ(6) NOT NULL,
    "close_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "test_windows_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "questions" (
    "id" UUID NOT NULL,
    "test_id" UUID NOT NULL,
    "type" "QuestionType" NOT NULL,
    "prompt" TEXT NOT NULL,
    "code_snippet" TEXT,
    "code_language" VARCHAR(32),
    "points" SMALLINT NOT NULL DEFAULT 1,
    "order_no" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "question_options" (
    "id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "is_correct" BOOLEAN NOT NULL DEFAULT false,
    "order_no" INTEGER NOT NULL,

    CONSTRAINT "question_options_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "question_keys" (
    "question_id" UUID NOT NULL,
    "accepted_answers" JSONB NOT NULL,
    "match_mode" "MatchMode" NOT NULL DEFAULT 'TRIM_CASE_INSENSITIVE',

    CONSTRAINT "question_keys_pkey" PRIMARY KEY ("question_id")
);

-- CreateTable
CREATE TABLE "exam_sessions" (
    "id" UUID NOT NULL,
    "test_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "status" "ExamStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "question_order" JSONB NOT NULL,
    "option_order" JSONB NOT NULL,
    "started_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "submitted_at" TIMESTAMPTZ(6),
    "submit_reason" "SubmitReason",
    "violation_count" SMALLINT NOT NULL DEFAULT 0,
    "score" DECIMAL(8,2),
    "max_score" DECIMAL(8,2),
    "last_heartbeat_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "client_info" JSONB,

    CONSTRAINT "exam_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exam_answers" (
    "session_id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "selected_option_id" UUID,
    "text_answer" TEXT,
    "client_seq" INTEGER NOT NULL DEFAULT 0,
    "saved_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_correct" BOOLEAN,
    "points_awarded" DECIMAL(8,2),

    CONSTRAINT "exam_answers_pkey" PRIMARY KEY ("session_id","question_id")
);

-- CreateTable
CREATE TABLE "proctor_events" (
    "id" BIGSERIAL NOT NULL,
    "session_id" UUID NOT NULL,
    "type" "ProctorEventType" NOT NULL,
    "is_violation" BOOLEAN NOT NULL DEFAULT false,
    "counted" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT NOT NULL DEFAULT '',
    "client_ts" TIMESTAMPTZ(6),
    "server_ts" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metadata" JSONB,

    CONSTRAINT "proctor_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_audit_logs" (
    "id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "action" VARCHAR(64) NOT NULL,
    "entity" VARCHAR(64) NOT NULL,
    "entity_id" VARCHAR(64) NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_nim_key" ON "users"("nim");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "auth_sessions_user_id_idx" ON "auth_sessions"("user_id");

-- CreateIndex
CREATE INDEX "auth_sessions_expires_at_idx" ON "auth_sessions"("expires_at");

-- CreateIndex
CREATE INDEX "login_attempts_identifier_created_at_idx" ON "login_attempts"("identifier", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "shifts_code_key" ON "shifts"("code");

-- CreateIndex
CREATE INDEX "shift_enrollments_shift_id_idx" ON "shift_enrollments"("shift_id");

-- CreateIndex
CREATE INDEX "shift_assistants_user_id_idx" ON "shift_assistants"("user_id");

-- CreateIndex
CREATE INDEX "announcements_published_at_idx" ON "announcements"("published_at" DESC);

-- CreateIndex
CREATE INDEX "announcements_shift_id_idx" ON "announcements"("shift_id");

-- CreateIndex
CREATE INDEX "announcements_author_id_idx" ON "announcements"("author_id");

-- CreateIndex
CREATE UNIQUE INDEX "files_storage_key_key" ON "files"("storage_key");

-- CreateIndex
CREATE INDEX "files_uploaded_by_idx" ON "files"("uploaded_by");

-- CreateIndex
CREATE UNIQUE INDEX "modules_slug_key" ON "modules"("slug");

-- CreateIndex
CREATE INDEX "modules_material_file_id_idx" ON "modules"("material_file_id");

-- CreateIndex
CREATE UNIQUE INDEX "modules_academic_period_order_no_key" ON "modules"("academic_period", "order_no");

-- CreateIndex
CREATE INDEX "ta_submissions_module_id_submitted_at_idx" ON "ta_submissions"("module_id", "submitted_at");

-- CreateIndex
CREATE INDEX "ta_submissions_user_id_idx" ON "ta_submissions"("user_id");

-- CreateIndex
CREATE INDEX "ta_submissions_file_id_idx" ON "ta_submissions"("file_id");

-- CreateIndex
CREATE UNIQUE INDEX "ta_submissions_module_id_user_id_key" ON "ta_submissions"("module_id", "user_id");

-- CreateIndex
CREATE INDEX "ta_grades_graded_by_idx" ON "ta_grades"("graded_by");

-- CreateIndex
CREATE UNIQUE INDEX "tests_module_id_key" ON "tests"("module_id");

-- CreateIndex
CREATE INDEX "test_windows_shift_id_idx" ON "test_windows"("shift_id");

-- CreateIndex
CREATE UNIQUE INDEX "test_windows_test_id_shift_id_key" ON "test_windows"("test_id", "shift_id");

-- CreateIndex
CREATE INDEX "questions_test_id_is_active_idx" ON "questions"("test_id", "is_active");

-- CreateIndex
CREATE INDEX "question_options_question_id_idx" ON "question_options"("question_id");

-- CreateIndex
CREATE INDEX "exam_sessions_test_id_status_idx" ON "exam_sessions"("test_id", "status");

-- CreateIndex
CREATE INDEX "exam_sessions_user_id_idx" ON "exam_sessions"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "exam_sessions_test_id_user_id_key" ON "exam_sessions"("test_id", "user_id");

-- CreateIndex
CREATE INDEX "exam_answers_question_id_idx" ON "exam_answers"("question_id");

-- CreateIndex
CREATE INDEX "exam_answers_selected_option_id_idx" ON "exam_answers"("selected_option_id");

-- CreateIndex
CREATE INDEX "proctor_events_session_id_server_ts_idx" ON "proctor_events"("session_id", "server_ts");

-- CreateIndex
CREATE INDEX "admin_audit_logs_entity_entity_id_idx" ON "admin_audit_logs"("entity", "entity_id");

-- CreateIndex
CREATE INDEX "admin_audit_logs_actor_id_created_at_idx" ON "admin_audit_logs"("actor_id", "created_at");

-- AddForeignKey
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shift_enrollments" ADD CONSTRAINT "shift_enrollments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shift_enrollments" ADD CONSTRAINT "shift_enrollments_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "shifts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shift_assistants" ADD CONSTRAINT "shift_assistants_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "shifts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shift_assistants" ADD CONSTRAINT "shift_assistants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "shifts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "files" ADD CONSTRAINT "files_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "modules" ADD CONSTRAINT "modules_material_file_id_fkey" FOREIGN KEY ("material_file_id") REFERENCES "files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ta_submissions" ADD CONSTRAINT "ta_submissions_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "modules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ta_submissions" ADD CONSTRAINT "ta_submissions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ta_submissions" ADD CONSTRAINT "ta_submissions_file_id_fkey" FOREIGN KEY ("file_id") REFERENCES "files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ta_grades" ADD CONSTRAINT "ta_grades_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "ta_submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ta_grades" ADD CONSTRAINT "ta_grades_graded_by_fkey" FOREIGN KEY ("graded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tests" ADD CONSTRAINT "tests_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "modules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_windows" ADD CONSTRAINT "test_windows_test_id_fkey" FOREIGN KEY ("test_id") REFERENCES "tests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_windows" ADD CONSTRAINT "test_windows_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "shifts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "questions" ADD CONSTRAINT "questions_test_id_fkey" FOREIGN KEY ("test_id") REFERENCES "tests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_options" ADD CONSTRAINT "question_options_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_keys" ADD CONSTRAINT "question_keys_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_sessions" ADD CONSTRAINT "exam_sessions_test_id_fkey" FOREIGN KEY ("test_id") REFERENCES "tests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_sessions" ADD CONSTRAINT "exam_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_answers" ADD CONSTRAINT "exam_answers_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "exam_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_answers" ADD CONSTRAINT "exam_answers_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "questions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_answers" ADD CONSTRAINT "exam_answers_selected_option_id_fkey" FOREIGN KEY ("selected_option_id") REFERENCES "question_options"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proctor_events" ADD CONSTRAINT "proctor_events_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "exam_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_audit_logs" ADD CONSTRAINT "admin_audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ───────────── CHECK constraints & partial index (tidak bisa diekspresikan di Prisma) ─────────────

-- Praktikan wajib punya NIM
ALTER TABLE "users" ADD CONSTRAINT "users_praktikan_nim_chk"
  CHECK ("role" <> 'PRAKTIKAN' OR "nim" IS NOT NULL);
-- Email selalu lowercase
ALTER TABLE "users" ADD CONSTRAINT "users_email_lower_chk"
  CHECK ("email" = lower("email"));

ALTER TABLE "shifts" ADD CONSTRAINT "shifts_day_of_week_chk"
  CHECK ("day_of_week" BETWEEN 1 AND 7);
ALTER TABLE "shifts" ADD CONSTRAINT "shifts_time_range_chk"
  CHECK ("end_time" > "start_time");

ALTER TABLE "files" ADD CONSTRAINT "files_size_chk"
  CHECK ("size_bytes" >= 0);

ALTER TABLE "modules" ADD CONSTRAINT "modules_deadline_chk"
  CHECK ("deadline_at" > "open_at");
ALTER TABLE "modules" ADD CONSTRAINT "modules_late_until_chk"
  CHECK (
    ("late_policy" = 'LOCK' AND "late_until" IS NULL)
    OR ("late_policy" = 'ALLOW_LATE' AND "late_until" IS NOT NULL AND "late_until" > "deadline_at")
  );
ALTER TABLE "modules" ADD CONSTRAINT "modules_ta_max_size_chk"
  CHECK ("ta_max_size_mb" BETWEEN 1 AND 100);
ALTER TABLE "modules" ADD CONSTRAINT "modules_ta_kind_chk"
  CHECK ("ta_allow_file" OR "ta_allow_github");
ALTER TABLE "modules" ADD CONSTRAINT "modules_order_no_chk"
  CHECK ("order_no" >= 1);

ALTER TABLE "ta_submissions" ADD CONSTRAINT "ta_submissions_kind_payload_chk"
  CHECK (
    ("kind" = 'FILE'   AND "file_id" IS NOT NULL AND "github_url" IS NULL)
    OR ("kind" = 'GITHUB' AND "github_url" IS NOT NULL AND "file_id" IS NULL)
  );
ALTER TABLE "ta_submissions" ADD CONSTRAINT "ta_submissions_revision_chk"
  CHECK ("revision" >= 1);

ALTER TABLE "ta_grades" ADD CONSTRAINT "ta_grades_score_chk"
  CHECK ("score" BETWEEN 0 AND 100);

ALTER TABLE "tests" ADD CONSTRAINT "tests_duration_chk"
  CHECK ("duration_minutes" > 0);
ALTER TABLE "tests" ADD CONSTRAINT "tests_max_violations_chk"
  CHECK ("max_violations" >= 1);
ALTER TABLE "tests" ADD CONSTRAINT "tests_question_count_chk"
  CHECK ("question_count" IS NULL OR "question_count" > 0);

ALTER TABLE "test_windows" ADD CONSTRAINT "test_windows_range_chk"
  CHECK ("close_at" > "open_at");

ALTER TABLE "questions" ADD CONSTRAINT "questions_points_chk"
  CHECK ("points" >= 0);

ALTER TABLE "exam_sessions" ADD CONSTRAINT "exam_sessions_expiry_chk"
  CHECK ("expires_at" > "started_at");
ALTER TABLE "exam_sessions" ADD CONSTRAINT "exam_sessions_violation_count_chk"
  CHECK ("violation_count" >= 0);
ALTER TABLE "exam_sessions" ADD CONSTRAINT "exam_sessions_submitted_chk"
  CHECK (
    ("status" IN ('IN_PROGRESS', 'SUSPENDED') AND "submitted_at" IS NULL AND "submit_reason" IS NULL)
    OR ("status" IN ('SUBMITTED', 'EXPIRED', 'FLAGGED_DISQUALIFIED') AND "submitted_at" IS NOT NULL AND "submit_reason" IS NOT NULL)
  );

ALTER TABLE "exam_answers" ADD CONSTRAINT "exam_answers_one_kind_chk"
  CHECK ("selected_option_id" IS NULL OR "text_answer" IS NULL);

CREATE INDEX "exam_sessions_active_expires_at_idx"
  ON "exam_sessions" ("expires_at")
  WHERE "status" IN ('IN_PROGRESS', 'SUSPENDED');
