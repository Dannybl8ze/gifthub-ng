# Connecting the shop to Amazon Aurora DSQL

> The shop uses Supabase for now ([`supabase-setup.md`](supabase-setup.md)): AWS hasn't finished verifying the
> account, so it refuses to create the DSQL cluster. These steps are for switching later.

The code is ready. These steps happen in your AWS and Vercel accounts, so only you can do them.
Until step 4 is done the site keeps working: it tells customers their order hasn't been received and
asks them to send it on WhatsApp.

**Cost.** Aurora DSQL has no server that runs while the shop is quiet. AWS includes 100,000 DPUs of
activity and 1 GB of storage free each month; anything above that is billed (and covered by your
account credits while they last).

## Before real customer details go into AWS

1. Change the password of the mailbox your AWS account is registered to, and turn on two-factor sign-in for it.
2. Turn on MFA for the AWS **root user** (account menu → Security credentials).
3. Billing and Cost Management → Budgets → create a monthly cost budget with an email alert. In its
   advanced options, leave credits out of the calculation, so you see spending that credits are covering.

## 1. Create the database

1. In the AWS console, switch the region (top right) to **US East (N. Virginia) us-east-1**. This is
   close to where Vercel runs the site by default.
2. Open **Aurora DSQL** → **Create cluster** → **Single Region** → **Quick create**. Keep deletion protection on.
3. When the status is **Active**, note down the cluster's **endpoint** (`….dsql.us-east-1.on.aws`) and its **ARN**.

## 2. Let Vercel sign in to AWS without stored keys

First find your two Vercel names in the dashboard address bar: `vercel.com/TEAM_SLUG/PROJECT_NAME`.
In the Vercel project, check Settings → Security → **Secure backend access with OIDC federation** is on,
with the issuer mode set to **Team**.

**a. Identity provider.** AWS → IAM → Identity providers → Add provider → **OpenID Connect**.

- Provider URL: `https://oidc.vercel.com/TEAM_SLUG`
- Audience: `https://vercel.com/TEAM_SLUG`

**b. Permission.** IAM → Policies → Create policy → JSON. Name it `gifthub-db-connect`.
Replace `CLUSTER_ARN` with the ARN from step 1.

```json
{
  "Version": "2012-10-17",
  "Statement": [{ "Effect": "Allow", "Action": "dsql:DbConnect", "Resource": "CLUSTER_ARN" }]
}
```

**c. Role.** IAM → Roles → Create role → **Custom trust policy**. Replace `ACCOUNT_ID` (your 12-digit
account number), `TEAM_SLUG` and `PROJECT_NAME`. Attach `gifthub-db-connect`, name the role
**`gifthub-vercel`**, and copy its ARN.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Federated": "arn:aws:iam::ACCOUNT_ID:oidc-provider/oidc.vercel.com/TEAM_SLUG" },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "oidc.vercel.com/TEAM_SLUG:sub": "owner:TEAM_SLUG:project:PROJECT_NAME:environment:production",
          "oidc.vercel.com/TEAM_SLUG:aud": "https://vercel.com/TEAM_SLUG"
        }
      }
    }
  ]
}
```

Only the live (production) site can use this role; preview deployments can't reach customer data.

## 3. Create the tables

In the Aurora DSQL console, open your cluster → **Connect with Query editor** → **Connect as admin**.

1. Run each statement in [`db/schema.sql`](../db/schema.sql), **one at a time**.
2. In [`db/dsql-access.sql`](../db/dsql-access.sql), replace `YOUR_ACCOUNT_ID`, then run each statement one at a time.

## 4. Tell the website

Vercel → project → Settings → Environment Variables, **Production** only:

| Name | Value |
|---|---|
| `DSQL_ENDPOINT` | the endpoint from step 1 |
| `DSQL_ROLE_ARN` | the role ARN from step 2c |

Then redeploy (Deployments → latest → ⋯ → Redeploy).

## 5. Check it

Place a test order on the live site. The confirmation should say **"Thank you"**, not "One more step",
and the order should appear in `/admin/orders`.

If it doesn't, open the Vercel project → Logs and look for a line starting `[db]`:

| The log says | Meaning |
|---|---|
| `VercelOidcTokenError` | OIDC federation is off for the Vercel project |
| `AssumeRoleWithWebIdentity` / `AccessDenied` | The role's trust policy doesn't match your team slug, project name or audience |
| `28000` or "access denied" | The policy lacks `dsql:DbConnect`, or the ARN in `AWS IAM GRANT` isn't this role |
| `42P01` (relation does not exist) | `db/schema.sql` hasn't been run |
| `42501` (permission denied) | The `GRANT` lines in `db/dsql-access.sql` haven't been run |
| `ENOTFOUND` or timeout | `DSQL_ENDPOINT` is mistyped |

## Looking after the data

- Check `/admin/orders` and `/admin/support` daily: the site doesn't email or message you when something arrives yet.
- The admin screens show the latest 200 orders and messages.
- The website's database role can't delete rows. To delete someone's details when they ask, connect as admin
  in the query editor, for example: `DELETE FROM shop.orders WHERE customer_email = 'person@example.com';`
