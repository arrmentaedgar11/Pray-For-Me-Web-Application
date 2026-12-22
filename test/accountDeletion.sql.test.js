import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";

const pglite = process.env.PGLITE_PACKAGE_DIR;
const skip = pglite ? false : "Set PGLITE_PACKAGE_DIR to the isolated PGlite package directory";
const id = (number) => `10000000-0000-4000-8000-${String(number).padStart(12, "0")}`;
const [alice, bob, carol, aliceSession, bobSession, aliceRequest, bobRequest] =
  Array.from({ length: 7 }, (_, i) => id(i + 1));
const avatar = `${alice}/avatar.png`;

async function fixture(t) {
  const { PGlite } = await import(pathToFileURL(join(pglite, "dist/index.js")).href);
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE SCHEMA private;
    CREATE SCHEMA storage;
    GRANT USAGE ON SCHEMA auth, private, storage TO authenticated;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT current_setting('request.jwt.claim.sub', true)::uuid $$;

    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE TABLE auth.sessions (id uuid PRIMARY KEY, user_id uuid REFERENCES auth.users ON DELETE CASCADE);
    CREATE TABLE public.profiles (id uuid PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE);
    CREATE TABLE public.prayer_requests (
      id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES public.profiles ON DELETE CASCADE,
      prayed_count integer NOT NULL DEFAULT 0 CHECK (prayed_count >= 0)
    );
    CREATE TABLE public.prayer_comments (
      id uuid PRIMARY KEY, request_id uuid REFERENCES public.prayer_requests ON DELETE CASCADE,
      user_id uuid REFERENCES public.profiles ON DELETE CASCADE
    );
    CREATE TABLE public.prayer_interactions (LIKE public.prayer_comments INCLUDING ALL);
    ALTER TABLE public.prayer_interactions ADD FOREIGN KEY (request_id) REFERENCES public.prayer_requests ON DELETE CASCADE;
    ALTER TABLE public.prayer_interactions ADD FOREIGN KEY (user_id) REFERENCES public.profiles ON DELETE CASCADE;
    CREATE FUNCTION public.fixture_increment_prayers() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN UPDATE public.prayer_requests SET prayed_count = prayed_count + 1 WHERE id = NEW.request_id; RETURN NEW; END;
    $$;
    CREATE TRIGGER fixture_increment AFTER INSERT ON public.prayer_interactions
      FOR EACH ROW EXECUTE FUNCTION public.fixture_increment_prayers();
    CREATE TABLE public.saved_requests (
      request_id uuid REFERENCES public.prayer_requests ON DELETE CASCADE,
      user_id uuid REFERENCES public.profiles ON DELETE CASCADE
    );
    CREATE TABLE public.notifications (
      id uuid PRIMARY KEY, request_id uuid REFERENCES public.prayer_requests ON DELETE CASCADE,
      user_id uuid REFERENCES public.profiles ON DELETE CASCADE,
      actor_id uuid REFERENCES public.profiles ON DELETE SET NULL, type text, source_id uuid
    );
    CREATE TABLE public.content_cards (id uuid PRIMARY KEY, created_by uuid REFERENCES auth.users ON DELETE SET NULL);
    CREATE TABLE public.site_content (content_key text PRIMARY KEY, updated_by uuid REFERENCES auth.users ON DELETE SET NULL);
    CREATE TABLE public.categories (id uuid PRIMARY KEY);
    ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.content_cards ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.prayer_comments ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.prayer_interactions ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.prayer_requests ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.saved_requests ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.site_content ENABLE ROW LEVEL SECURITY;

    CREATE TABLE storage.buckets (id text PRIMARY KEY, owner_id text, versioning_status text);
    CREATE TABLE storage.objects (bucket_id text REFERENCES storage.buckets, name text, owner_id text, owner uuid);
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    GRANT INSERT ON storage.objects TO authenticated;
    CREATE POLICY fixture_owner_upload ON storage.objects FOR INSERT TO authenticated
      WITH CHECK (owner_id = auth.uid()::text AND split_part(name, '/', 1) = auth.uid()::text);

    INSERT INTO auth.users VALUES ('${alice}'), ('${bob}'), ('${carol}');
    INSERT INTO auth.sessions VALUES ('${aliceSession}', '${alice}'), ('${bobSession}', '${bob}');
    INSERT INTO public.profiles SELECT id FROM auth.users;
    INSERT INTO public.prayer_requests (id, user_id) VALUES ('${aliceRequest}', '${alice}'), ('${bobRequest}', '${bob}');
    INSERT INTO public.prayer_comments VALUES ('${id(10)}', '${bobRequest}', '${alice}'), ('${id(11)}', '${aliceRequest}', '${bob}'), ('${id(12)}', '${bobRequest}', '${carol}');
    INSERT INTO public.prayer_interactions VALUES ('${id(13)}', '${bobRequest}', '${alice}'), ('${id(14)}', '${aliceRequest}', '${bob}'), ('${id(15)}', '${bobRequest}', '${carol}');
    UPDATE public.prayer_requests SET prayed_count = 12 WHERE id = '${bobRequest}';
    INSERT INTO public.saved_requests VALUES ('${aliceRequest}', '${bob}'), ('${bobRequest}', '${alice}'), ('${bobRequest}', '${carol}');
    INSERT INTO public.notifications VALUES
      ('${id(20)}', '${bobRequest}', '${bob}', '${alice}', 'comment', '${id(10)}'),
      ('${id(21)}', '${bobRequest}', '${bob}', '${alice}', 'prayer', '${id(13)}'),
      ('${id(22)}', '${bobRequest}', '${bob}', '${alice}', 'comment', '${id(99)}'),
      ('${id(23)}', '${bobRequest}', '${bob}', '${carol}', 'comment', '${id(12)}'),
      ('${id(24)}', '${aliceRequest}', '${alice}', '${bob}', 'prayer', '${id(14)}'),
      ('${id(25)}', '${bobRequest}', '${bob}', '${carol}', 'prayer', '${id(98)}');
    INSERT INTO public.content_cards VALUES ('${id(30)}', '${alice}');
    INSERT INTO public.site_content VALUES ('background', '${alice}');
    INSERT INTO storage.buckets (id) VALUES ('profile-avatars'), ('featured-media');
    INSERT INTO storage.objects (bucket_id, name, owner_id) VALUES
      ('profile-avatars', '${avatar}', '${alice}'), ('featured-media', 'bob.png', '${bob}');
  `);
  await db.exec(await readFile(new URL("../supabase/migrations/20261210000100_permanent_account_deletion.sql", import.meta.url), "utf8"));
  return db;
}

async function step(db, finalize, session = aliceSession) {
  const { rows } = await db.query("SELECT public.permanently_delete_account($1, $2, $3) AS result", [alice, session, finalize]);
  return rows[0].result;
}

test("Postgres deletes a disposable account and reconciles surviving activity", { skip }, async (t) => {
  const db = await fixture(t);
  const { rows: [access] } = await db.query(`SELECT
    has_function_privilege('authenticated', 'public.permanently_delete_account(uuid,uuid,boolean)', 'EXECUTE') AS browser,
    has_function_privilege('service_role', 'public.permanently_delete_account(uuid,uuid,boolean)', 'EXECUTE') AS service`);
  assert.deepEqual(access, { browser: false, service: true });
  assert.deepEqual(await step(db, false, bobSession), { status: "session_ended" });

  await db.query("INSERT INTO storage.objects (bucket_id, name, owner_id) VALUES ('featured-media', 'shared.png', $1)", [alice]);
  assert.deepEqual(await step(db, false), { status: "storage_review" });
  // Simulate the supervisor's reviewed ownership reassignment in this fixture.
  await db.query("UPDATE storage.objects SET owner_id = NULL WHERE name = 'shared.png'");
  await db.query("INSERT INTO storage.objects (bucket_id, name, owner_id) VALUES ('profile-avatars', $1, $2)", [`${alice}/mismatch.png`, bob]);
  assert.deepEqual(await step(db, false), { status: "storage_review" });
  await db.query("DELETE FROM storage.objects WHERE name = $1", [`${alice}/mismatch.png`]);

  await db.exec("UPDATE storage.buckets SET versioning_status = 'ENABLED' WHERE id = 'profile-avatars'");
  assert.deepEqual(await step(db, false), { status: "storage_review" });
  await db.exec("UPDATE storage.buckets SET versioning_status = 'DISABLED' WHERE id = 'profile-avatars'");

  assert.deepEqual(await step(db, false), { status: "storage_review" });
  assert.deepEqual(await step(db, true), { status: "storage_review" });
  // Simulate reviewed cleanup in this disposable database.
  await db.query("DELETE FROM storage.objects WHERE name = $1", [avatar]);
  assert.deepEqual(await step(db, false), { status: "ready" });
  assert.deepEqual(await step(db, null), { status: "ready" });
  await db.query("INSERT INTO storage.objects (bucket_id, name, owner_id) VALUES ('profile-avatars', $1, $2)", [avatar, alice]);
  assert.deepEqual(await step(db, true), { status: "storage_review" });
  await db.query("UPDATE storage.objects SET owner_id = $1 WHERE name = $2", [bob, avatar]);
  assert.deepEqual(await step(db, true), { status: "storage_review" });
  assert.deepEqual((await db.query("SELECT owner_id FROM storage.objects WHERE name = $1", [avatar])).rows, [{ owner_id: bob }]);
  await db.query("DELETE FROM storage.objects WHERE name = $1", [avatar]);
  await db.exec("SET ROLE service_role");
  assert.deepEqual(await step(db, true), { status: "deleted" });
  await db.exec("RESET ROLE");
  assert.deepEqual(await step(db, true), { status: "session_ended" });

  assert.deepEqual((await db.query("SELECT id FROM auth.users ORDER BY id")).rows, [{ id: bob }, { id: carol }]);
  assert.deepEqual((await db.query("SELECT id FROM auth.sessions ORDER BY id")).rows, [{ id: bobSession }]);
  assert.deepEqual((await db.query("SELECT id, prayed_count FROM public.prayer_requests")).rows, [{ id: bobRequest, prayed_count: 1 }]);
  assert.deepEqual((await db.query("SELECT id FROM public.prayer_comments")).rows, [{ id: id(12) }]);
  assert.deepEqual((await db.query("SELECT id FROM public.prayer_interactions")).rows, [{ id: id(15) }]);
  assert.deepEqual((await db.query("SELECT user_id, request_id FROM public.saved_requests")).rows, [{ user_id: carol, request_id: bobRequest }]);
  assert.deepEqual((await db.query("SELECT id FROM public.notifications ORDER BY id")).rows, [{ id: id(23) }, { id: id(25) }]);
  assert.deepEqual((await db.query("SELECT created_by FROM public.content_cards")).rows, [{ created_by: null }]);
  assert.deepEqual((await db.query("SELECT updated_by FROM public.site_content")).rows, [{ updated_by: null }]);
  assert.deepEqual((await db.query("SELECT name FROM storage.objects ORDER BY name")).rows, [{ name: "bob.png" }, { name: "shared.png" }]);

  await db.query("INSERT INTO public.prayer_interactions VALUES ($1, $2, $3)", [id(16), bobRequest, bob]);
  assert.equal((await db.query("SELECT prayed_count FROM public.prayer_requests")).rows[0].prayed_count, 2);

  await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [alice]);
  await db.exec("SET ROLE authenticated");
  await assert.rejects(db.query("INSERT INTO storage.objects (bucket_id, name, owner_id) VALUES ('profile-avatars', $1, $2)", [avatar, alice]), { code: "PDT01" });
  await db.exec("RESET ROLE");

  // Storage persists completed uploads with elevated privileges. An
  // ownerless write in the deleted account's avatar folder must still fail.
  await assert.rejects(db.query("INSERT INTO storage.objects (bucket_id, name) VALUES ('profile-avatars', $1)", [avatar]), { code: "PDT01" });
  await assert.rejects(db.query("UPDATE storage.objects SET owner_id = $1 WHERE name = 'bob.png'", [alice]), { code: "PDT01" });
  await assert.rejects(db.query("INSERT INTO storage.buckets (id, owner_id) VALUES ('late-bucket', $1)", [alice]), { code: "PDT01" });
});

test("Postgres rolls back the notification and count changes if hard deletion fails", { skip }, async (t) => {
  const db = await fixture(t);
  await db.query("DELETE FROM storage.objects WHERE name = $1", [avatar]);
  await db.exec(`
    CREATE FUNCTION auth.fixture_block_deletion() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'fixture deletion failure'; END;
    $$;
    CREATE TRIGGER fixture_block_deletion BEFORE DELETE ON auth.users
      FOR EACH ROW EXECUTE FUNCTION auth.fixture_block_deletion();
  `);
  await assert.rejects(step(db, true), /fixture deletion failure/);
  assert.equal((await db.query("SELECT count(*)::int AS total FROM auth.users")).rows[0].total, 3);
  assert.equal((await db.query("SELECT count(*)::int AS total FROM public.notifications")).rows[0].total, 6);
  assert.equal((await db.query("SELECT prayed_count FROM public.prayer_requests WHERE id = $1", [bobRequest])).rows[0].prayed_count, 12);
});

test("Postgres aborts hard deletion if delayed Storage metadata is visible before commit", { skip }, async (t) => {
  const db = await fixture(t);
  await db.query("DELETE FROM storage.objects WHERE name = $1", [avatar]);
  assert.deepEqual(await step(db, false), { status: "ready" });
  await db.exec(`
    CREATE FUNCTION auth.fixture_delayed_upload() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        INSERT INTO storage.objects (bucket_id, name, owner_id)
        VALUES ('profile-avatars', OLD.id::text || '/late.png', OLD.id::text);
        RETURN OLD;
      END;
    $$;
    CREATE TRIGGER fixture_delayed_upload AFTER DELETE ON auth.users
      FOR EACH ROW EXECUTE FUNCTION auth.fixture_delayed_upload();
  `);
  await assert.rejects(step(db, true), { code: "PDT01" });
  assert.equal((await db.query("SELECT count(*)::int AS total FROM auth.users")).rows[0].total, 3);
  assert.equal((await db.query("SELECT count(*)::int AS total FROM public.notifications")).rows[0].total, 6);
});
