-- Two rules that Hibernate's "update" mode had left behind when the code changed.
-- Written so that it also works on databases that already had them right.
ALTER TABLE product DROP CONSTRAINT IF EXISTS product_category_check;
ALTER TABLE product ADD CONSTRAINT product_category_check CHECK (category IN
    ('WATER', 'PRESERVED_FOOD', 'DRY_GOODS', 'FREEZE_DRIED', 'STAPLES', 'MEDICINE', 'FUEL', 'OTHER'));

ALTER TABLE stockentry ALTER COLUMN purchaseddate DROP NOT NULL;
