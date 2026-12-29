-- When the last good backup was finished. The backup job sets it, not the application.
-- Null until the job has done so once, and then there are no warnings.
CREATE TABLE backup (
    id bigint PRIMARY KEY CHECK (id = 1),
    finishedat timestamp with time zone
);
INSERT INTO backup (id) VALUES (1);

ALTER TABLE reminderstate ADD COLUMN backupsenton date;
