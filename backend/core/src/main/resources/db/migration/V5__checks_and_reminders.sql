-- When someone last saw that the item is still there. Nobody has checked what was added before this.
ALTER TABLE stockentry ADD COLUMN checkedon date;
ALTER TABLE household ADD COLUMN checkeverymonths integer NOT NULL DEFAULT 6 CHECK (checkeverymonths > 0);

-- The expiry date that a reminder has been sent about, so that a changed date gives a new one
ALTER TABLE stockentry ADD COLUMN expiryremindedfor date;

-- When the last reminder of each kind was sent
CREATE TABLE reminderstate (
    id bigint PRIMARY KEY CHECK (id = 1),
    checksenton date,
    expirysenton date
);
INSERT INTO reminderstate (id) VALUES (1);

-- The server's own key pair for push messages. Made on first use. A new one would silence every phone.
CREATE TABLE pushkey (
    id bigint PRIMARY KEY CHECK (id = 1),
    publickey text NOT NULL,
    privatekey text NOT NULL
);

-- One row per phone or browser that wants reminders
CREATE TABLE pushsubscription (
    endpoint varchar(2048) PRIMARY KEY,
    p256dh varchar(255) NOT NULL,
    auth varchar(255) NOT NULL,
    language varchar(2) NOT NULL
);
