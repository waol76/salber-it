-- Salber Family Travel House — Cloudflare D1 SQLite Schema

CREATE TABLE IF NOT EXISTS allowed_users (
  email TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member', -- 'admin' | 'member'
  avatar TEXT,
  invited_by TEXT,
  joined_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS invites (
  token TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member',
  invited_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  accepted_at TEXT,
  revoked INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS planner_votes (
  trip_id TEXT NOT NULL,
  option_id TEXT NOT NULL,
  user_email TEXT NOT NULL,
  user_name TEXT NOT NULL,
  rank TEXT NOT NULL, -- 'top' | 'like' | 'maybe'
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (trip_id, option_id, user_email)
);

CREATE TABLE IF NOT EXISTS planner_ideas (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL,
  option_id TEXT NOT NULL DEFAULT 'general',
  category TEXT NOT NULL DEFAULT 'experience', -- 'experience' | 'stay' | 'food' | 'practical'
  title TEXT NOT NULL,
  note TEXT DEFAULT '',
  url TEXT DEFAULT '',
  author_email TEXT NOT NULL,
  author_name TEXT NOT NULL,
  upvotes_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS planner_comments (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL,
  option_id TEXT NOT NULL DEFAULT 'general',
  author_email TEXT NOT NULL,
  author_name TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS planner_checklist (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL,
  label_it TEXT NOT NULL,
  label_en TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  updated_by TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS planner_meta (
  trip_id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'voting', -- 'voting' | 'confirmed'
  winner_option_id TEXT,
  stops_json TEXT,
  updated_by TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Seed Salvo as initial admin
INSERT OR IGNORE INTO allowed_users (email, name, role, invited_by)
VALUES ('waol76@gmail.com', 'Salvo', 'admin', 'system');
