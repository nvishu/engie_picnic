BEGIN;

CREATE TABLE IF NOT EXISTS picnic_registrations (
    id BIGSERIAL PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    emp_id VARCHAR(120) NOT NULL,
    full_name VARCHAR(120) NOT NULL,
    mobile VARCHAR(10) NOT NULL,
    gender VARCHAR(120) NOT NULL,
    route VARCHAR(120) NOT NULL,
    pickup VARCHAR(120) NOT NULL,
    food VARCHAR(120) NOT NULL,
    shift VARCHAR(120) NOT NULL,
    travel_days VARCHAR(120) NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS picnic_registrations_emp_id_ci
    ON picnic_registrations (LOWER(emp_id));

CREATE INDEX IF NOT EXISTS picnic_registrations_created_idx
    ON picnic_registrations (created_at DESC, id DESC);

COMMIT;
