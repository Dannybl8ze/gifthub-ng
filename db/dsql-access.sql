-- Aurora DSQL only. Run once, as the "admin" database role, after db/schema.sql.
-- Creates the limited role the website signs in as. It can read, add and update rows,
-- but cannot delete them or change the tables.
-- Replace YOUR_ACCOUNT_ID with your 12-digit AWS account number before running.

CREATE ROLE gifthub_app WITH LOGIN;

AWS IAM GRANT gifthub_app TO 'arn:aws:iam::YOUR_ACCOUNT_ID:role/gifthub-vercel';

GRANT USAGE ON SCHEMA shop TO gifthub_app;

GRANT SELECT, INSERT, UPDATE ON shop.orders TO gifthub_app;

GRANT SELECT, INSERT, UPDATE ON shop.support_messages TO gifthub_app;
