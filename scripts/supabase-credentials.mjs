// Creates the website's own database password for Supabase. Run it in your own terminal:
//   node scripts/supabase-credentials.mjs "CONNECTION_STRING"
// CONNECTION_STRING is the "Transaction pooler" string from Supabase's Connect window, copied
// as it is. Leave [YOUR-PASSWORD] in place: the main database password isn't needed here.
// It prints one line for Supabase and one value for Vercel. Nothing is written to disk.
import { createHash, createHmac, pbkdf2Sync, randomBytes } from "node:crypto";

const ROLE = "gifthub_app";

function fail(message) {
  console.error(message);
  process.exit(1);
}

// Everything after the last "@" is the server; the project reference follows "postgres.".
const input = (process.argv[2] ?? "").trim();
const match = input.match(/^postgres(?:ql)?:\/\/postgres\.([a-z0-9]+):.*@([a-z0-9.-]+\.pooler\.supabase\.com):(\d+)\/postgres/);
if (!match) {
  fail('Paste the "Transaction pooler" connection string from Supabase, in quotes, after the script name.');
}
const [, projectRef, host, port] = match;
if (port !== "6543") fail(`That string uses port ${port}. Choose "Transaction pooler", which uses port 6543.`);

// Letters, digits, - and _ only, so it never needs escaping inside the connection string.
const password = randomBytes(32).toString("base64url");

// Supabase gets a SCRAM-SHA-256 verifier (the form PostgreSQL stores), not the password itself,
// because the SQL Editor keeps a history of what you run.
const iterations = 4096;
const salt = randomBytes(16);
const salted = pbkdf2Sync(password, salt, iterations, 32, "sha256");
const hmac = (label) => createHmac("sha256", salted).update(label).digest();
const storedKey = createHash("sha256").update(hmac("Client Key")).digest("base64");
const verifier = `SCRAM-SHA-256$${iterations}:${salt.toString("base64")}$${storedKey}:${hmac("Server Key").toString("base64")}`;

console.log("\n1. Run this line in Supabase > SQL Editor:\n");
console.log(`ALTER ROLE ${ROLE} WITH PASSWORD '${verifier}';`);
console.log("\n2. In Vercel > Settings > Environment Variables, add DATABASE_URL (Production only, Sensitive) with this value.");
console.log("   It contains the password: don't share it or paste it into a chat.\n");
console.log(`postgresql://${ROLE}.${projectRef}:${password}@${host}:${port}/postgres`);
console.log("\nRunning this script again makes a new password; then do both steps again.\n");
