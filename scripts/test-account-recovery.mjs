// Run against a local app pointed at an empty, migrated test database.
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { Pool } from "pg";

const origin = new URL(process.env.NEXTAUTH_URL);
const database = new URL(process.env.DATABASE_URL);
for (const url of [origin, database]) {
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname), "Local testing only");
}

const db = new Pool({ connectionString: database.href });
const userIds = [];
const code = (size = 16) => randomBytes(size).toString("hex").toUpperCase();

async function fixture({ legacy = false, revoked = false, state = "profile" } = {}) {
  const id = randomUUID();
  const email = `${id}@example.test`;
  const secret = code(legacy ? 5 : 16);
  userIds.push(id);
  await db.query("insert into afora.users (id, email, profile_state) values ($1, $2, $3)", [
    id,
    email,
    state,
  ]);
  await db.query(
    `insert into afora.auth_recovery_codes (user_id, code_hash, hash_scheme, revoked_at)
     values ($1, $2, $3, case when $4 then now() else null end)`,
    [
      id,
      createHash("sha256").update(secret).digest("hex"),
      legacy ? "legacy_sha256" : "sha256",
      revoked,
    ]
  );
  return { id, email, secret };
}

function cookies(response) {
  return response.headers
    .getSetCookie()
    .map((value) => value.split(";", 1)[0])
    .join("; ");
}

async function recover(secret, email = "", withCsrf = true) {
  const csrf = await fetch(new URL("/api/auth/csrf", origin));
  assert.equal(csrf.status, 200);
  const { csrfToken } = await csrf.json();
  const response = await fetch(new URL("/api/auth/callback/recovery", origin), {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      cookie: cookies(csrf),
    },
    body: new URLSearchParams({
      code: secret,
      email,
      callbackUrl: "/home",
      csrfToken: withCsrf ? csrfToken : "",
      json: "true",
    }),
  });
  const { url } = await response.json();
  assert.ok(url);
  assert.notEqual(new URL(url, origin).searchParams.get("error"), "RecoveryUnavailable");
  const sessionCookie = cookies(response);
  if (!sessionCookie.includes("next-auth.session-token=")) return null;
  assert.equal(new URL(url, origin).pathname, "/home");
  const session = await fetch(new URL("/api/auth/session", origin), {
    headers: { cookie: sessionCookie },
  });
  return (await session.json()).user;
}

try {
  const modern = await fixture();
  assert.equal(await recover(modern.secret, "", false), null);
  assert.equal(await recover(code()), null);
  const prettyCode = modern.secret.toLowerCase().match(/.{4}/g).join("-");
  const concurrent = await Promise.all([recover(prettyCode), recover(modern.secret)]);
  assert.equal(concurrent.filter(Boolean).length, 1);
  assert.equal(concurrent.find(Boolean).id, modern.id);
  assert.equal(await recover(modern.secret), null);
  assert.equal(await recover((await fixture({ revoked: true })).secret), null);
  assert.equal(await recover((await fixture({ state: "reference_only" })).secret), null);

  const legacy = await fixture({ legacy: true });
  assert.equal(await recover(legacy.secret), null);
  assert.equal(await recover(legacy.secret, "missing@example.test"), null);
  const wrong = legacy.secret === "0000000000" ? "0000000001" : "0000000000";
  const rejected = await Promise.all(Array.from({ length: 8 }, () => recover(wrong, legacy.email)));
  assert.ok(rejected.every((user) => user === null));
  const { rows } = await db.query(
    "select failed_attempts from afora.auth_recovery_codes where user_id = $1",
    [legacy.id]
  );
  assert.equal(rows[0].failed_attempts, 5);
  assert.equal(await recover(legacy.secret, legacy.email), null);
  await db.query(
    `update afora.auth_recovery_codes
     set attempt_window_started_at = now() - interval '16 minutes' where user_id = $1`,
    [legacy.id]
  );
  assert.equal((await recover(legacy.secret, legacy.email.toUpperCase())).id, legacy.id);
  assert.equal(await recover(legacy.secret, legacy.email), null);

  console.log("Account recovery passed: session, CSRF, replay, revocation, and legacy rate limit");
} finally {
  await db.query("delete from afora.auth_recovery_codes where user_id = any($1::uuid[])", [
    userIds,
  ]);
  await db.query("delete from afora.users where id = any($1::uuid[])", [userIds]);
  await db.end();
}
