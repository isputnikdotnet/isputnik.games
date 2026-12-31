-- The games server's own data (docs/plan.md → Phase 2). Members are known by
-- the ids the home app forwards; nothing about them is stored beyond a display
-- name, so a match list can name an opponent who has not visited lately.
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS members (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  last_seen_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- One online match. The move list is the record: the position is replayed
-- through the engine on every read, so the database can never disagree with
-- the rules. Seats: 0 blue (moves first), 1 red.
CREATE TABLE IF NOT EXISTS matches (
  id            TEXT PRIMARY KEY,
  game          TEXT NOT NULL,
  options       TEXT NOT NULL,                 -- JSON, the game's options
  blue_id       TEXT NOT NULL,
  red_id        TEXT NOT NULL,
  created_by    TEXT NOT NULL,
  status        TEXT NOT NULL CHECK (status IN ('invited', 'playing', 'finished', 'declined', 'cancelled')),
  moves         TEXT NOT NULL DEFAULT '[]',    -- JSON array of the game's moves
  move_count    INTEGER NOT NULL DEFAULT 0,
  turn          INTEGER,                       -- 0 or 1 while playing
  finish_reason TEXT,                          -- the engine's reason once finished
  winner        INTEGER,                       -- 0, 1, or NULL for a draw
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  finished_at   TEXT,
  move_times    TEXT NOT NULL DEFAULT '[]',    -- JSON array: ms each move took (a game on the clock)
  turn_started_at TEXT,                        -- when the move now awaited began
  draw_offer    INTEGER,                       -- the seat offering a draw, while the offer stands
  draw_offers   TEXT NOT NULL DEFAULT '[null,null]', -- JSON: the move count at each seat's last offer
  takeback_offer  INTEGER,                     -- the seat asking to take back, while the request stands
  takeback_offers TEXT NOT NULL DEFAULT '[null,null]', -- JSON: the move count at each seat's last request
  takebacks       TEXT NOT NULL DEFAULT '[]'   -- JSON: [{ by, toMove }] for every takeback agreed
);

CREATE INDEX IF NOT EXISTS matches_blue ON matches (blue_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS matches_red ON matches (red_id, updated_at DESC);

-- A line said in a match's Comms panel. Kept with the match; after_move is the
-- move count when it was said, so the panel can slot it between the moves.
CREATE TABLE IF NOT EXISTS match_messages (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id   TEXT NOT NULL REFERENCES matches (id) ON DELETE CASCADE,
  author_id  TEXT NOT NULL,
  text       TEXT NOT NULL,
  after_move INTEGER NOT NULL,
  at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS match_messages_match ON match_messages (match_id, id);

-- The seed a match was dealt from, for a game dealt at random (Dominoes). Kept
-- apart from the match row, which is listed and sent to both players: the
-- seed decides every hand, so whoever saw it would know the other hand and
-- the boneyard. Only replay() in matches.ts reads it.
CREATE TABLE IF NOT EXISTS match_secrets (
  match_id TEXT PRIMARY KEY REFERENCES matches (id) ON DELETE CASCADE,
  seed     INTEGER NOT NULL
);

-- What happened, for the admin: who was refused at the gateway, who invited whom,
-- how a match ended, which move was thrown out, what broke. Read by the home app
-- through the gateway (GET /games/api/admin/events) and pruned after a season.
CREATE TABLE IF NOT EXISTS events (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  level      TEXT NOT NULL CHECK (level IN ('info', 'warn', 'error')),
  event      TEXT NOT NULL,
  actor_id   TEXT,
  actor_name TEXT,
  match_id   TEXT,
  ip         TEXT,
  request_id TEXT,
  detail     TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS events_at ON events (at DESC);
CREATE INDEX IF NOT EXISTS events_event ON events (event, at DESC);

-- A game against the computer, played in a member's browser and reported here
-- when it ends, for the family leaderboard's vs Computer tab. The game itself
-- never reaches the server; game_key is the browser's id for it, so a result
-- reported twice (a reload of the finished game) is kept once.
CREATE TABLE IF NOT EXISTS computer_results (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id   TEXT NOT NULL,
  game        TEXT NOT NULL,
  level       TEXT NOT NULL CHECK (level IN ('easy', 'normal', 'hard')),
  result      TEXT NOT NULL CHECK (result IN ('won', 'lost', 'drawn')),
  game_key    TEXT NOT NULL,
  finished_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  strength    INTEGER,                         -- chess at a strength of 0-100 (custom or adaptive); NULL for a named level
  UNIQUE (member_id, game_key)
);

CREATE INDEX IF NOT EXISTS computer_results_at ON computer_results (finished_at DESC);

-- Chess puzzles: a member's first try at each puzzle, with their puzzle
-- rating before and after it (their rating is their latest row's). A second
-- try is practice and is not kept. hints: 0 none, 1 the piece, 2 the move.
CREATE TABLE IF NOT EXISTS puzzle_attempts (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id     TEXT NOT NULL,
  puzzle_id     TEXT NOT NULL,
  solved        INTEGER NOT NULL CHECK (solved IN (0, 1)),
  hints         INTEGER NOT NULL CHECK (hints BETWEEN 0 AND 2),
  rating_before INTEGER NOT NULL,
  rating_after  INTEGER NOT NULL,
  finished_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (member_id, puzzle_id)
);

-- Crossmath: a member's first solve of each puzzle, with their rating before and
-- after it (their rating is their latest row's). best_seconds is the quickest
-- solve with no hints, this one or a later try; seconds is NULL for a solve from
-- before the clock always ran.
CREATE TABLE IF NOT EXISTS crossmath_results (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id     TEXT NOT NULL,
  puzzle_id     TEXT NOT NULL,
  level         TEXT NOT NULL CHECK (level IN ('easy', 'medium', 'hard', 'expert')),
  hints         INTEGER NOT NULL,
  seconds       INTEGER,
  best_seconds  INTEGER,
  rating_before INTEGER NOT NULL,
  rating_after  INTEGER NOT NULL,
  finished_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (member_id, puzzle_id)
);

-- A finished game played on one device (against the computer, or two at one
-- screen), kept for review. Online matches are in matches already. game_key
-- is the browser's own id for the game, so a resend changes nothing; moves
-- were replayed through the rules before they were kept.
CREATE TABLE IF NOT EXISTS game_records (
  id            TEXT PRIMARY KEY,
  member_id     TEXT NOT NULL,
  game          TEXT NOT NULL,
  game_key      TEXT NOT NULL,
  mode          TEXT NOT NULL CHECK (mode IN ('computer', 'local')),
  level         TEXT CHECK (level IN ('easy', 'normal', 'hard')),
  seat          INTEGER,
  moves         TEXT NOT NULL,
  finish_reason TEXT NOT NULL,
  winner        INTEGER,
  finished_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  -- The game's options (null for chess, which has none) and a deal's seed.
  options       TEXT,
  seed          INTEGER,
  UNIQUE (member_id, game_key)
);

CREATE INDEX IF NOT EXISTS game_records_member ON game_records (member_id, finished_at DESC);

-- A finished run of a game for one player (arcade.ts). The score is what the
-- server's own replay of seed + inputs came to, never a number the browser
-- sent; the inputs are kept so the run can be replayed again. game_key is the
-- browser's id for the run, so a resend changes nothing.
CREATE TABLE IF NOT EXISTS arcade_scores (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id   TEXT NOT NULL,
  game        TEXT NOT NULL,
  variant     TEXT NOT NULL,
  score       INTEGER NOT NULL,
  seed        INTEGER NOT NULL,
  inputs      TEXT NOT NULL,                   -- JSON [[tick, input], …]
  ticks       INTEGER NOT NULL,
  game_key    TEXT NOT NULL,
  finished_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (member_id, game_key)
);

CREATE INDEX IF NOT EXISTS arcade_scores_board ON arcade_scores (game, variant, score DESC);

-- Football Dynasty (docs/football-plan.md › Server). A world is one member's,
-- kept as the engine's plain JSON in `state`; the columns beside it are what
-- a list and the guards need without reading it.
CREATE TABLE IF NOT EXISTS football_worlds (
  id          TEXT PRIMARY KEY,
  owner_id    TEXT NOT NULL,
  seed        INTEGER NOT NULL,
  rules       INTEGER NOT NULL,
  season      INTEGER NOT NULL,
  date        INTEGER NOT NULL,
  phase       TEXT NOT NULL,
  user_club   INTEGER,
  state       TEXT NOT NULL,                   -- JSON, the engine's World
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS football_worlds_owner ON football_worlds (owner_id, updated_at DESC);

-- One row per date played, written in the same transaction as the date: a
-- retry, a double tap or a second tab can never play a date twice.
CREATE TABLE IF NOT EXISTS football_dates (
  world_id   TEXT NOT NULL REFERENCES football_worlds (id) ON DELETE CASCADE,
  season     INTEGER NOT NULL,
  date       INTEGER NOT NULL,
  played_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (world_id, season, date)
);

-- Every club's money, entry by entry; a club's cash is the sum of its rows.
CREATE TABLE IF NOT EXISTS football_ledger (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  world_id  TEXT NOT NULL REFERENCES football_worlds (id) ON DELETE CASCADE,
  club      INTEGER NOT NULL,
  season    INTEGER NOT NULL,
  date      INTEGER NOT NULL,
  kind      TEXT NOT NULL,
  amount    INTEGER NOT NULL,
  ref       INTEGER
);

CREATE INDEX IF NOT EXISTS football_ledger_club ON football_ledger (world_id, club, season);

-- The full log of a match the member's club played, for the match screen and
-- the 2D replay. Kept two seasons unless starred.
CREATE TABLE IF NOT EXISTS football_match_logs (
  world_id  TEXT NOT NULL REFERENCES football_worlds (id) ON DELETE CASCADE,
  fixture   INTEGER NOT NULL,
  season    INTEGER NOT NULL,
  starred   INTEGER NOT NULL DEFAULT 0,
  state     TEXT NOT NULL,                     -- JSON, the engine's MatchState
  PRIMARY KEY (world_id, fixture)
);

-- A shared world's members (docs/football-plan.md › Shared worlds): the owner
-- joins when the first invitation goes out; each member manages one club.
-- `ready` is the date (season * 100 + date) the member has pressed Ready for.
CREATE TABLE IF NOT EXISTS football_world_members (
  world_id    TEXT NOT NULL REFERENCES football_worlds (id) ON DELETE CASCADE,
  member_id   TEXT NOT NULL,
  status      TEXT NOT NULL,                   -- invited | joined
  ready       INTEGER,
  invited_by  TEXT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (world_id, member_id)
);

CREATE INDEX IF NOT EXISTS football_world_members_member ON football_world_members (member_id, status);

-- A shared world's schedule: the date plays at this time each day if not
-- everyone has pressed Ready by then. `due` is the next time, in UTC.
CREATE TABLE IF NOT EXISTS football_schedules (
  world_id   TEXT PRIMARY KEY REFERENCES football_worlds (id) ON DELETE CASCADE,
  at         TEXT NOT NULL,                    -- HH:MM, the owner's local time
  time_zone  TEXT NOT NULL,                    -- IANA, from the owner's browser
  due        TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS football_schedules_due ON football_schedules (due);

-- Pictures from imported rosters (docs/football-plan.md › Roster import, ›
-- The library): player photos, club logos and stadium photos, uploaded from a
-- member's browser. Each is stored once by its content's hash; a world links
-- the names its roster uses to them (football-pictures.ts). A picture no
-- world links to is swept.
CREATE TABLE IF NOT EXISTS football_pictures (
  hash      TEXT PRIMARY KEY,                  -- sha256 of data, hex
  type      TEXT NOT NULL,                     -- image/png, image/jpeg, image/webp
  data      BLOB NOT NULL
);

CREATE TABLE IF NOT EXISTS football_world_pictures (
  world_id  TEXT NOT NULL REFERENCES football_worlds (id) ON DELETE CASCADE,
  name      TEXT NOT NULL,                     -- roster.ts › photoName
  hash      TEXT NOT NULL REFERENCES football_pictures (hash),
  PRIMARY KEY (world_id, name)
);
CREATE INDEX IF NOT EXISTS football_world_pictures_hash ON football_world_pictures (hash);

-- The library (docs/football-plan.md › The library): rosters any member adds
-- for the family to start careers from, with their pictures. A career copies
-- the roster when it starts (football_worlds.state), and is linked to its item
-- so pictures the item gains later reach it too.
CREATE TABLE IF NOT EXISTS football_library (
  id          TEXT PRIMARY KEY,
  owner_id    TEXT NOT NULL,                   -- who added it; they and admins change it
  name        TEXT NOT NULL,
  roster      TEXT NOT NULL,                   -- the roster file, checked (roster.ts)
  clubs       INTEGER NOT NULL,
  players     INTEGER NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS football_library_pictures (
  item_id   TEXT NOT NULL REFERENCES football_library (id) ON DELETE CASCADE,
  name      TEXT NOT NULL,                     -- roster.ts › photoName
  hash      TEXT NOT NULL REFERENCES football_pictures (hash),
  PRIMARY KEY (item_id, name)
);
CREATE INDEX IF NOT EXISTS football_library_pictures_hash ON football_library_pictures (hash);

CREATE TABLE IF NOT EXISTS football_library_worlds (
  world_id  TEXT PRIMARY KEY REFERENCES football_worlds (id) ON DELETE CASCADE,
  item_id   TEXT NOT NULL REFERENCES football_library (id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS football_library_worlds_item ON football_library_worlds (item_id);

-- Aviation Dynasty (docs/aviation-plan.md › On the server). A member may keep
-- several airlines and plays one at a time: `state` is the engine's plain JSON, played on by the server from the
-- member's decisions. The columns beside it are the server's own figures, for the
-- family's comparison. A closed airline keeps them and gives up its state.
CREATE TABLE IF NOT EXISTS aviation_airlines (
  id          TEXT PRIMARY KEY,
  owner_id    TEXT NOT NULL,
  name        TEXT NOT NULL,
  choice      TEXT NOT NULL,                   -- JSON: country, city, backer, extra promises
  paint       TEXT NOT NULL,                   -- JSON: colours
  state       TEXT,                            -- JSON, the engine's State; NULL once ended
  revision    INTEGER NOT NULL DEFAULT 0,      -- decisions sent on an older one are refused
  month       INTEGER NOT NULL DEFAULT 0,
  worth       REAL NOT NULL DEFAULT 0,         -- millions of dollars
  fleet       INTEGER NOT NULL DEFAULT 0,
  places      INTEGER NOT NULL DEFAULT 0,
  own_lists   INTEGER NOT NULL DEFAULT 0,      -- ever played with the member's own aircraft or rivals
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ended_at    TEXT,
  playing     INTEGER NOT NULL DEFAULT 1,      -- the one the member has open (its index is made in db.ts)
  lists       TEXT                             -- JSON: the aircraft and rivals this airline is played with
);

-- What an airline was worth when each year ended: the fair way to compare them.
CREATE TABLE IF NOT EXISTS aviation_years (
  airline_id  TEXT NOT NULL REFERENCES aviation_airlines (id) ON DELETE CASCADE,
  year        INTEGER NOT NULL,
  worth       REAL NOT NULL,
  PRIMARY KEY (airline_id, year)
);

-- A member's own aircraft, rival airlines and names of engines, as the tables they loaded last: what
-- their next airline starts with. Each airline keeps its own in `lists`. `old` was
-- used while a member had one airline, and is empty now.
CREATE TABLE IF NOT EXISTS aviation_lists (
  owner_id    TEXT PRIMARY KEY,
  aircraft    TEXT,
  airlines    TEXT,
  engines     TEXT,
  old         TEXT
);

-- The family's library: lists of aircraft, rival airlines or names of engines any member adds, for
-- everyone to play with. Playing with one copies it into aviation_lists.
CREATE TABLE IF NOT EXISTS aviation_library (
  id          TEXT PRIMARY KEY,
  owner_id    TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('aircraft', 'airlines', 'engines')),
  name        TEXT NOT NULL,
  list        TEXT NOT NULL,                   -- the table, as the engine writes it
  count       INTEGER NOT NULL,
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (owner_id, kind, name)
);

CREATE TABLE IF NOT EXISTS aviation_designs (
  id          TEXT PRIMARY KEY,
  owner_id    TEXT NOT NULL,
  design      TEXT NOT NULL,                   -- JSON, the engine's Design
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS aviation_designs_owner ON aviation_designs (owner_id, updated_at DESC);

-- The best aircraft handed in for each airline brief. `rules` says which formulas
-- gave the score: it is worked out again from the design when they change.
CREATE TABLE IF NOT EXISTS aviation_briefs (
  owner_id    TEXT NOT NULL,
  brief       TEXT NOT NULL,
  design      TEXT NOT NULL,
  score       INTEGER,
  rules       INTEGER NOT NULL,
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (owner_id, brief)
);
