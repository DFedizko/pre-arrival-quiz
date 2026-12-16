CREATE TABLE IF NOT EXISTS quizzes (
    id TEXT PRIMARY KEY,
    building_id TEXT NOT NULL,
    version INTEGER NOT NULL CHECK (version >= 1),
    house_rules_hash TEXT NOT NULL,
    generated_by TEXT NOT NULL,
    judged_by TEXT NOT NULL,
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
