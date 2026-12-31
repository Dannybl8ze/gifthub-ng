# Connecting the shop to Supabase

The code is ready. Until step 4 is done the site keeps working: it tells customers their order hasn't
been received and asks them to send it on WhatsApp.

**Cost.** The Free plan is $0: 500 MB, no automatic backups, and Supabase pauses the project after a week
without activity. A paused database can't save orders, so Vercel runs a small check every day
(`vercel.json` → `/api/keep-alive`) to keep it active. Move to Pro (from $25 a month: daily backups, never
paused) once real orders come in regularly.

## 1. Create the project

Supabase → New project:

- **Name** `gifthub`, **Region** East US (North Virginia), close to where Vercel runs the site by default.
- **Database password**: generate one and keep it in your password manager. The website doesn't use it.
- **Enable Data API**: off. The website connects to the database directly.

## 2. Create the tables

SQL Editor → run all of [`db/schema.sql`](../db/schema.sql), then all of
[`db/supabase-access.sql`](../db/supabase-access.sql).

## 3. Give the website its own password

The website signs in as `gifthub_app`, which can read, add and update orders but can't delete them.

1. In Supabase, click **Connect** and copy the **Transaction pooler** string (port 6543). Leave
   `[YOUR-PASSWORD]` in it as it is.
2. In your own terminal, in the project folder, run:

   ```
   node scripts/supabase-credentials.mjs "PASTE_THE_STRING_HERE"
   ```

3. Run the `ALTER ROLE` line it prints in the SQL Editor. It holds a scrambled form of the password, not
   the password itself.

## 4. Tell the website

Vercel → project → Settings → Environment Variables, **Production** only, marked **Sensitive**:

| Name | Value |
|---|---|
| `DATABASE_URL` | the `postgresql://gifthub_app…` line the script printed |

Leave `DSQL_ENDPOINT` unset: if both are set, the site uses Aurora DSQL. Then redeploy
(Deployments → latest → ⋯ → Redeploy).

## 5. Check it

Open `/api/keep-alive` on the live site: it should say `"database":"connected"`. Then place a test order. The
confirmation should say **"Thank you"**, not "One more step", and the order should appear in `/admin/orders`.

If it doesn't, open the Vercel project → Logs and look for a line starting `[db]`:

| The log says | Meaning |
|---|---|
| `tenant/user … not found` | The project reference or server name in `DATABASE_URL` is wrong, or the project is paused |
| `28P01` or "password authentication failed" | The `ALTER ROLE` line wasn't run, or came from a different run of the script |
| `42P01` (relation does not exist) | `db/schema.sql` hasn't been run |
| `42501` (permission denied) | `db/supabase-access.sql` hasn't been run |
| `SELF_SIGNED_CERT_IN_CHAIN` | Supabase has changed its certificate authority; update `lib/db/supabase-ca.ts` |

## Looking after the data

- Check `/admin/orders` and `/admin/support` daily: the site doesn't email or message you when something arrives yet.
- The admin screens show the latest 200 orders and messages.
- The Free plan has no backups. Export `shop.orders` from the SQL Editor (results → Export → CSV) now and then.
- To delete someone's details when they ask, use the SQL Editor, for example:
  `DELETE FROM shop.orders WHERE customer_email = 'person@example.com';`
- To change the website's password, repeat steps 3 and 4.
