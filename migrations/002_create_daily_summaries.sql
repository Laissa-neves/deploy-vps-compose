CREATE TABLE daily_summaries (
  day        date NOT NULL,
  type       text NOT NULL,
  total      integer NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (day, type)
);
