-- Kilocalories per 100 g, or per 100 ml of what is counted in litres. Null when nobody has said.
-- On a product it is the usual value, for items that do not have their own.
ALTER TABLE product ADD COLUMN kcalper100 integer CHECK (kcalper100 BETWEEN 0 AND 900);
ALTER TABLE stockentry ADD COLUMN kcalper100 integer CHECK (kcalper100 BETWEEN 0 AND 900);
ALTER TABLE knownitem ADD COLUMN kcalper100 integer;

-- The average need according to Livsmedelsverket
ALTER TABLE household ADD COLUMN kcalperpersonday integer NOT NULL DEFAULT 2350 CHECK (kcalperpersonday > 0);
