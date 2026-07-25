-- Extend facilities table: break address into components, add capacity/status/dates fields

-- Rename address → street_address
alter table facilities rename column address to street_address;

-- Add new columns
alter table facilities
  add column city            text,
  add column state           text,
  add column zip_code        text,
  add column capacity        integer,
  add column floors          integer,
  add column is_active       boolean not null default true,
  add column acquired_date   date,
  add column vacated_date    date,
  add column photo_url       text,
  add column notes           text;
