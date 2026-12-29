-- Places used to be free text on each stock entry. A box is a place that stands in another place.
CREATE SEQUENCE place_seq INCREMENT BY 50;
CREATE TABLE place (
    id bigint PRIMARY KEY,
    name varchar(255) NOT NULL,
    inside_id bigint REFERENCES place (id) CHECK (inside_id <> id)
);
CREATE UNIQUE INDEX place_name_key ON place (lower(name));

INSERT INTO place (id, name)
SELECT nextval('place_seq'), name FROM (
    SELECT DISTINCT ON (lower(trim(location))) trim(location) AS name
    FROM stockentry WHERE trim(location) <> '' ORDER BY lower(trim(location)), id) used;

ALTER TABLE stockentry ADD COLUMN place_id bigint REFERENCES place (id);
UPDATE stockentry s SET place_id = p.id FROM place p WHERE lower(p.name) = lower(trim(s.location));
ALTER TABLE stockentry DROP COLUMN location;

-- Six equal cans used to be six rows. They become one row under a new id, so that a client that is
-- still waiting to delete one of the old rows cannot delete all six.
ALTER TABLE stockentry ADD COLUMN packagecount integer NOT NULL DEFAULT 1 CHECK (packagecount > 0);

CREATE TEMPORARY TABLE merged ON COMMIT DROP AS
SELECT array_agg(id) AS old_ids, product_id, quantity, subtype, min(purchaseddate) AS purchaseddate,
       expirydate, place_id, notes, count(*) AS packages
FROM stockentry
GROUP BY product_id, quantity, subtype, expirydate, place_id, notes
HAVING count(*) > 1;

INSERT INTO stockentry
    (id, product_id, quantity, subtype, purchaseddate, expirydate, place_id, notes, packagecount)
SELECT nextval('stockentry_seq'), product_id, quantity, subtype, purchaseddate, expirydate, place_id, notes, packages
FROM merged;

DELETE FROM stockentry WHERE id IN (SELECT unnest(old_ids) FROM merged);

-- Hibernate takes ids in blocks that start 50 below the next value, where the ones above are
SELECT nextval('place_seq'), nextval('stockentry_seq');

-- Requests that have been carried out, so that sending one again changes nothing
CREATE TABLE operation (
    id uuid PRIMARY KEY,
    stockentry_id bigint
);

-- What the household has bought, also when it is eaten
CREATE TABLE knownitem (
    product_id bigint NOT NULL REFERENCES product (id) ON DELETE CASCADE,
    name varchar(255) NOT NULL,
    quantity double precision NOT NULL
);
CREATE UNIQUE INDEX knownitem_key ON knownitem (product_id, lower(name));
INSERT INTO knownitem (product_id, name, quantity)
SELECT DISTINCT ON (product_id, lower(subtype)) product_id, subtype, quantity
FROM stockentry WHERE trim(subtype) <> '' ORDER BY product_id, lower(subtype), id DESC;
