-- Personal accounts. The shared read-only login goes away. "admin" stays as a spare key.
DELETE FROM users WHERE username <> 'admin';

-- Someone who is invited has no password yet
ALTER TABLE users ALTER COLUMN password DROP NOT NULL;

ALTER TABLE users DROP COLUMN role;
ALTER TABLE users ADD COLUMN access varchar(255) NOT NULL DEFAULT 'MANAGE'
    CHECK (access IN ('READ', 'WRITE', 'MANAGE'));
ALTER TABLE users ALTER COLUMN access DROP DEFAULT;

-- What a login cookie refers to. A new value ends all logins of the person. Cookies used to hold
-- the username, so with that as the first value the phones that are logged in stay so.
ALTER TABLE users ADD COLUMN sessionkey varchar(255) UNIQUE;
UPDATE users SET sessionkey = username;
ALTER TABLE users ALTER COLUMN sessionkey SET NOT NULL;

-- The link for choosing a password works for whoever has it, so only a hash is kept
ALTER TABLE users ADD COLUMN invitehash varchar(255) UNIQUE;
ALTER TABLE users ADD COLUMN inviteexpires timestamp with time zone;

CREATE UNIQUE INDEX users_username_key_lower ON users (lower(username));

-- Reminders end with the login that asked for them. Until now everyone has shared one.
ALTER TABLE pushsubscription ADD COLUMN user_id bigint REFERENCES users (id) ON DELETE CASCADE;
UPDATE pushsubscription SET user_id = (SELECT id FROM users WHERE username = 'admin');
ALTER TABLE pushsubscription ALTER COLUMN user_id SET NOT NULL;
