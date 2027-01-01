/*
 * Isolated regression test for the migration; never connects to a real DB.
 * Install @electric-sql/pglite separately, or set PGLITE_MODULE to its JS entry.
 * This fixture reproduces the relevant existing ledger/mission columns and
 * the paid-mission guard; a preview against the actual Supabase schema is still required.
 */
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const { PGlite } = await import(process.env.PGLITE_MODULE || '@electric-sql/pglite')
const db = new PGlite()
try {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE missions (
      id uuid PRIMARY KEY, client_id uuid NOT NULL, is_test boolean NOT NULL DEFAULT false,
      logic_version int NOT NULL DEFAULT 2, status text NOT NULL DEFAULT 'negotiation', artisan_id uuid,
      provider_accepted_at timestamptz, price_confirmed_version int, mode text DEFAULT 'standard',
      workflow_revision int NOT NULL DEFAULT 0, updated_at timestamptz DEFAULT now(), total int NOT NULL DEFAULT 15000,
      revision text DEFAULT 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
    );
    CREATE TABLE jeko_checkouts (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), mission_id uuid REFERENCES missions(id),
      store_id uuid NOT NULL, quote_revision text NOT NULL, amount int NOT NULL,
      urgent_before_matching boolean NOT NULL DEFAULT false, status text NOT NULL DEFAULT 'creating',
      request_id text, payment_link_id text UNIQUE, redirect_url text
    );
    CREATE UNIQUE INDEX checkout_open ON jeko_checkouts(mission_id) WHERE status <> 'error';
    CREATE TABLE transactions(mission_id uuid, status text);
    CREATE TABLE payment_simulations(mission_id uuid);
    CREATE TABLE mission_events(mission_id uuid, actor_id uuid, action text, previous_status text, next_status text, details jsonb);
    CREATE FUNCTION get_client_quote(mid uuid, actor uuid) RETURNS jsonb LANGUAGE sql AS
      $$ SELECT jsonb_build_object('total',total,'quote_revision',revision) FROM missions WHERE id=mid AND client_id=actor $$;
    CREATE FUNCTION confirm_jeko_checkout(checkout_id uuid, provider_id text) RETURNS text LANGUAGE sql AS $$ SELECT 'paid'::text $$;
    CREATE FUNCTION payment_guard() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.status='payment' AND NOT EXISTS(SELECT 1 FROM jeko_checkouts WHERE mission_id=NEW.id AND status='paid') THEN
          RAISE EXCEPTION 'No verified payment';
        END IF; RETURN NEW;
      END $$;
    CREATE TRIGGER guard BEFORE UPDATE ON missions FOR EACH ROW EXECUTE FUNCTION payment_guard();
  `)
  const user = '10000000-0000-4000-8000-000000000001'
  const artisan = '20000000-0000-4000-8000-000000000001'
  const standard = '30000000-0000-4000-8000-000000000001'
  const urgent = '30000000-0000-4000-8000-000000000002'
  const test = '30000000-0000-4000-8000-000000000003'
  const legacy = '30000000-0000-4000-8000-000000000004'
  await db.query(`INSERT INTO missions(id,client_id,artisan_id,provider_accepted_at,price_confirmed_version) VALUES
    ($1,$5,$6,now(),1),($2,$5,$6,now(),1),($3,$5,$6,now(),1),($4,$5,$6,now(),1)`,
      [standard,urgent,test,legacy,user,artisan])
  await db.query("UPDATE missions SET is_test=true WHERE id=$1",[test])
  await db.query("UPDATE missions SET status='diagnostic',artisan_id=NULL,provider_accepted_at=NULL,price_confirmed_version=NULL WHERE id=$1",[urgent])
  const prior = (await db.query("INSERT INTO jeko_checkouts(mission_id,store_id,quote_revision,amount,status) VALUES($1,$2,'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',15000,'pending') RETURNING id",[legacy,artisan])).rows[0]
  await db.exec(await readFile(new URL('../supabase/migrations/202701010001_fineopay_checkouts.sql',import.meta.url),'utf8'))

  const reserve = async (mission, mode='production', isUrgent=false, actor=user, revision='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa') =>
    (await db.query('SELECT reserve_fineopay_link($1,$2,$3,$4,$5,$6) AS result',[mission,actor,'afrione',mode,revision,isUrgent])).rows[0].result
  const confirm = async (checkout, ref, amount=15000, env='production') =>
    (await db.query('SELECT confirm_fineopay_checkout($1,$2,$3,$4,$5) AS result',[checkout,'afrione',env,ref,amount])).rows[0].result
  const mission = async id => (await db.query('SELECT * FROM missions WHERE id=$1',[id])).rows[0]

  await assert.rejects(() => reserve(standard,'sandbox'),/mission_not_payable/)
  await assert.rejects(() => reserve(test,'production'),/mission_not_payable/)
  await assert.rejects(() => reserve(standard,'production',false,artisan),/mission_not_payable/)
  await assert.rejects(() => reserve(standard,'production',false,user,'bad-revision'),/quote_changed/)
  const old = await reserve(legacy)
  assert.equal(old.id,prior.id); assert.equal(old.provider,'jeko'); assert.equal(old.created,false)
  const checkout = await reserve(standard)
  assert.equal(checkout.created,true); assert.equal(checkout.provider,'fineopay')
  assert.equal((await reserve(standard)).id,checkout.id)
  assert.equal((await mission(standard)).status,'negotiation')
  await assert.rejects(() => confirm(checkout.id,'wrong-amount',14999),/fineopay_transaction_mismatch/)
  assert.equal(await confirm(checkout.id,'trx-std'),'paid')
  assert.equal((await mission(standard)).status,'payment')
  assert.equal(await confirm(checkout.id,'trx-std'),'paid')
  assert.equal(await confirm(checkout.id,'trx-duplicate'),'paid')
  assert.equal((await db.query("SELECT count(*)::int AS n FROM fineopay_receipts WHERE disposition='duplicate'")).rows[0].n,1)
  assert.equal((await db.query("SELECT count(*)::int AS n FROM mission_events WHERE mission_id=$1",[standard])).rows[0].n,1)
  const urgentPayment = await reserve(urgent,'production',true)
  await assert.rejects(() => confirm(urgentPayment.id,'trx-std'),/fineopay_reference_reuse/)
  assert.equal(await confirm(urgentPayment.id,'trx-urgent'),'paid')
  assert.equal((await mission(urgent)).mode,'urgent')
  const testPayment = await reserve(test,'sandbox')
  assert.equal(await confirm(testPayment.id,'trx-test',15000,'sandbox'),'paid')
  assert.equal((await mission(test)).is_test,true)
  console.log('FineoPay SQL isolated regression OK (legacy continuity, authority, amount, replay, duplicates, standard, urgent, sandbox).')
} finally { await db.close() }
