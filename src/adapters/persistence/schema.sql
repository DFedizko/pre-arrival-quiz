CREATE TABLE IF NOT EXISTS quizzes (
    id TEXT PRIMARY KEY,
    building_id TEXT NOT NULL,
    version INTEGER NOT NULL CHECK (version >= 1),
    house_rules_hash TEXT NOT NULL,
    generated_by TEXT NOT NULL,
    judged_by TEXT NOT NULL,
    strategy TEXT NOT NULL DEFAULT 'full' CHECK (strategy IN ('full', 'past-mistakes')),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (building_id, version)
) STRICT;

CREATE TABLE IF NOT EXISTS questions (
    quiz_id TEXT NOT NULL REFERENCES quizzes (id),
    id TEXT NOT NULL,
    position INTEGER NOT NULL,
    text TEXT NOT NULL,
    source_quote TEXT NOT NULL,
    risk TEXT NOT NULL CHECK (risk IN ('low', 'medium', 'high')),
    weight REAL NOT NULL,
    PRIMARY KEY (quiz_id, id),
    UNIQUE (quiz_id, position)
) STRICT;

CREATE TABLE IF NOT EXISTS question_options (
    quiz_id TEXT NOT NULL,
    question_id TEXT NOT NULL,
    option_id TEXT NOT NULL,
    text TEXT NOT NULL,
    is_correct INTEGER NOT NULL CHECK (is_correct IN (0, 1)),
    PRIMARY KEY (quiz_id, question_id, option_id),
    FOREIGN KEY (quiz_id, question_id) REFERENCES questions (quiz_id, id)
) STRICT;

CREATE TABLE IF NOT EXISTS attempts (
    id TEXT PRIMARY KEY,
    quiz_id TEXT NOT NULL REFERENCES quizzes (id),
    guest_reference TEXT NOT NULL,
    attempt_number INTEGER NOT NULL CHECK (attempt_number BETWEEN 1 AND 3),
    started_at TEXT NOT NULL,
    submitted_at TEXT,
    final_score REAL,
    final_percentage REAL,
    UNIQUE (quiz_id, guest_reference, attempt_number)
) STRICT;

CREATE TABLE IF NOT EXISTS attempt_questions (
    attempt_id TEXT NOT NULL REFERENCES attempts (id),
    question_id TEXT NOT NULL,
    position INTEGER NOT NULL,
    PRIMARY KEY (attempt_id, question_id),
    UNIQUE (attempt_id, position)
) STRICT;

CREATE TABLE IF NOT EXISTS answers (
    attempt_id TEXT NOT NULL,
    question_id TEXT NOT NULL,
    points REAL NOT NULL CHECK (points BETWEEN 0 AND 4),
    PRIMARY KEY (attempt_id, question_id),
    FOREIGN KEY (attempt_id, question_id) REFERENCES attempt_questions (attempt_id, question_id)
) STRICT;

CREATE TABLE IF NOT EXISTS answer_selections (
    attempt_id TEXT NOT NULL,
    question_id TEXT NOT NULL,
    option_id TEXT NOT NULL,
    PRIMARY KEY (attempt_id, question_id, option_id),
    FOREIGN KEY (attempt_id, question_id) REFERENCES answers (attempt_id, question_id)
) STRICT;
