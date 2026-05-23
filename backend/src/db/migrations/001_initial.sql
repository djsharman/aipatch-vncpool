DO $$ BEGIN
  CREATE TYPE display_status AS ENUM ('checked_out');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE archive_reason AS ENUM ('released', 'expired', 'restart_cleanup');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS displays (
  id              SERIAL PRIMARY KEY,
  display_number  INTEGER NOT NULL UNIQUE,
  pid             INTEGER NOT NULL,
  lease_id        UUID NOT NULL UNIQUE,
  status          display_status NOT NULL DEFAULT 'checked_out',
  checked_out_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at      TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_displays_lease_id ON displays(lease_id);
CREATE INDEX IF NOT EXISTS idx_displays_expires_at ON displays(expires_at);

CREATE TABLE IF NOT EXISTS display_counter (
  id            INTEGER PRIMARY KEY DEFAULT 1,
  next_display  INTEGER NOT NULL DEFAULT 1000,
  CHECK (id = 1)
);

INSERT INTO display_counter (id, next_display) VALUES (1, 1000)
  ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS displays_archive (
  id              SERIAL PRIMARY KEY,
  display_number  INTEGER NOT NULL,
  pid             INTEGER NOT NULL,
  lease_id        UUID NOT NULL,
  checked_out_at  TIMESTAMPTZ NOT NULL,
  expires_at      TIMESTAMPTZ NOT NULL,
  archived_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reason          archive_reason NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_archive_archived_at ON displays_archive(archived_at DESC);
