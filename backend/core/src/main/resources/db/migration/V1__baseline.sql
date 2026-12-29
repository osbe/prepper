-- The schema as Hibernate had built it in production up to version 0.28.0. Databases from
-- before Flyway are marked as being at this version, without running this file.
CREATE SEQUENCE product_seq INCREMENT BY 50;
CREATE SEQUENCE stockentry_seq INCREMENT BY 50;
CREATE SEQUENCE users_seq INCREMENT BY 50;

CREATE TABLE product (
    id bigint PRIMARY KEY,
    name varchar(255) NOT NULL,
    category varchar(255) NOT NULL,
    unit varchar(255) NOT NULL,
    targetquantity double precision NOT NULL,
    notes varchar(255),
    CONSTRAINT product_category_check CHECK (category IN
        ('WATER', 'PRESERVED_FOOD', 'DRY_GOODS', 'FREEZE_DRIED', 'MEDICINE', 'FUEL', 'OTHER')),
    CONSTRAINT product_unit_check CHECK (unit IN ('LITERS', 'KG', 'CANS', 'PIECES', 'GRAMS'))
);

CREATE TABLE stockentry (
    id bigint PRIMARY KEY,
    product_id bigint NOT NULL REFERENCES product (id),
    quantity double precision NOT NULL,
    subtype varchar(255),
    purchaseddate date NOT NULL,
    expirydate date NOT NULL,
    location varchar(255),
    notes varchar(255)
);

CREATE TABLE users (
    id bigint PRIMARY KEY,
    username varchar(255) NOT NULL UNIQUE,
    password varchar(255) NOT NULL,
    role varchar(255) NOT NULL
);
