-- Where the household keeps what it only ticks off, such as a radio
ALTER TABLE product ADD COLUMN place_id bigint REFERENCES place (id);
