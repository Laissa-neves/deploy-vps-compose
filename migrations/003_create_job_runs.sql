CREATE TABLE job_runs (
  id          bigserial PRIMARY KEY,
  job         text NOT NULL,
  status      text NOT NULL CHECK (status IN ('ok', 'error')),
  detail      text,
  started_at  timestamptz NOT NULL,
  finished_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX job_runs_started_at_idx ON job_runs (started_at DESC);
