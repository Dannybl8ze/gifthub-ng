-- GiftHub NG database schema (PostgreSQL / Amazon Aurora DSQL).
-- Run once. Aurora DSQL allows one schema statement per transaction, which is what
-- you get by default in psql and the DSQL query editor: run them one at a time.

CREATE SCHEMA IF NOT EXISTS shop;

CREATE TABLE IF NOT EXISTS shop.orders (
  id                text PRIMARY KEY,
  created_at        timestamptz NOT NULL DEFAULT now(),
  status            text NOT NULL DEFAULT 'pending',
  payment_method    text NOT NULL,
  payment_status    text NOT NULL DEFAULT 'unpaid',
  payment_reference text,
  subtotal          integer NOT NULL,
  delivery_fee      integer NOT NULL,
  total             integer NOT NULL,
  customer_name     text NOT NULL,
  customer_email    text NOT NULL,
  customer_phone    text NOT NULL,
  address           text NOT NULL,
  city              text NOT NULL,
  state             text NOT NULL,
  notes             text,
  items             text NOT NULL
);

CREATE TABLE IF NOT EXISTS shop.support_messages (
  id         text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  name       text NOT NULL,
  email      text NOT NULL,
  topic      text NOT NULL,
  order_id   text,
  message    text NOT NULL,
  status     text NOT NULL DEFAULT 'new'
);
