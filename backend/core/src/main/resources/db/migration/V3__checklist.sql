-- A product is now a need on the household's checklist: either an amount, or something one has or lacks.
CREATE TABLE household (
    id bigint PRIMARY KEY CHECK (id = 1),
    people integer NOT NULL CHECK (people > 0),
    days integer NOT NULL CHECK (days > 0)
);

ALTER TABLE product ADD COLUMN area varchar(255);
UPDATE product SET area = CASE
    WHEN category = 'WATER' THEN 'WATER'
    WHEN category = 'MEDICINE' THEN 'HEALTH'
    WHEN category = 'FUEL' THEN 'HEAT'
    WHEN category = 'OTHER' THEN 'OTHER'
    ELSE 'FOOD' END;
ALTER TABLE product ALTER COLUMN area SET NOT NULL;
ALTER TABLE product ADD CONSTRAINT product_area_check CHECK (area IN
    ('WATER', 'FOOD', 'HEAT', 'LIGHT', 'INFORMATION', 'HEALTH', 'PAPERS', 'OTHER'));

ALTER TABLE product ADD COLUMN tracking varchar(255) NOT NULL DEFAULT 'AMOUNT';
ALTER TABLE product ADD CONSTRAINT product_tracking_check CHECK (tracking IN ('AMOUNT', 'CHECK'));

ALTER TABLE product ADD COLUMN answer varchar(255);
ALTER TABLE product ADD CONSTRAINT product_answer_check CHECK (answer IN ('HAVE', 'MISSING', 'NOT_NEEDED'));

ALTER TABLE product ADD COLUMN targetperpersonday double precision;
