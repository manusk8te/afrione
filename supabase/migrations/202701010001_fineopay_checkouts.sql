BEGIN;

-- Keep the existing ledger and partial one-checkout-per-mission constraint.
-- Historical Jèko links stay valid; mission/quote/urgent guards already use this table.
ALTER TABLE public.jeko_checkouts ALTER COLUMN store_id DROP NOT NULL;
ALTER TABLE public.jeko_checkouts
  ADD COLUMN provider text NOT NULL DEFAULT 'jeko' CHECK (provider IN ('jeko','fineopay')),
  ADD COLUMN provider_account text,
  ADD COLUMN provider_environment text,
  ADD CONSTRAINT checkout_provider_identity CHECK (
    (provider='jeko' AND store_id IS NOT NULL AND provider_account IS NULL AND provider_environment IS NULL)
    OR (provider='fineopay' AND store_id IS NULL AND provider_account IS NOT NULL
        AND provider_environment IS NOT NULL AND provider_environment IN ('sandbox','production'))
  );

ALTER TABLE public.jeko_checkouts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.jeko_checkouts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.jeko_checkouts TO service_role;

-- Capture every verified success, including another payment on a reusable link.
-- Only the first eligible success can advance the mission. Duplicates require review.
CREATE TABLE public.fineopay_receipts (
  business_code text NOT NULL,
  environment text NOT NULL CHECK(environment IN ('sandbox','production')),
  reference text NOT NULL,
  checkout_id uuid NOT NULL REFERENCES public.jeko_checkouts(id),
  amount integer NOT NULL CHECK(amount > 0),
  disposition text NOT NULL CHECK(disposition IN ('confirmed','review','duplicate')),
  received_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(business_code, environment, reference)
);
CREATE INDEX fineopay_receipts_checkout_idx ON public.fineopay_receipts(checkout_id);
ALTER TABLE public.fineopay_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fineopay_receipts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.fineopay_receipts TO service_role;

CREATE FUNCTION public.reserve_fineopay_link(mid uuid, actor uuid, business text, environment text, revision text, urgent boolean)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public AS $$
DECLARE m missions%ROWTYPE; checkout jeko_checkouts%ROWTYPE; quote jsonb;
BEGIN
  IF business IS NULL OR environment IS NULL OR environment NOT IN ('sandbox','production') THEN
    RAISE EXCEPTION 'provider_not_configured';
  END IF;
  SELECT * INTO m FROM missions WHERE id=mid FOR UPDATE;
  IF NOT FOUND OR m.client_id IS DISTINCT FROM actor OR m.logic_version < 2
     OR m.is_test IS DISTINCT FROM (environment='sandbox') THEN
    RAISE EXCEPTION 'mission_not_payable';
  END IF;
  SELECT * INTO checkout FROM jeko_checkouts WHERE mission_id=mid AND status <> 'error';
  IF FOUND THEN RETURN to_jsonb(checkout) || jsonb_build_object('created',false); END IF;
  IF EXISTS (SELECT 1 FROM transactions WHERE mission_id=mid AND status IN ('escrow','released'))
     OR EXISTS (SELECT 1 FROM payment_simulations WHERE mission_id=mid)
     OR (urgent AND (m.status NOT IN ('diagnostic','matching') OR m.artisan_id IS NOT NULL))
     OR (NOT urgent AND (m.status <> 'negotiation' OR m.provider_accepted_at IS NULL OR m.price_confirmed_version IS NULL)) THEN
    RAISE EXCEPTION 'mission_not_payable';
  END IF;
  quote := get_client_quote(mid,actor);
  IF revision IS DISTINCT FROM quote->>'quote_revision'
     OR coalesce((quote->>'total')::integer,0) NOT BETWEEN 200 AND 2000000 THEN
    RAISE EXCEPTION 'quote_changed';
  END IF;
  INSERT INTO jeko_checkouts(mission_id,store_id,provider,provider_account,provider_environment,quote_revision,amount,urgent_before_matching)
  VALUES(mid,NULL,'fineopay',business,environment,revision,(quote->>'total')::integer,urgent)
  RETURNING * INTO checkout;
  RETURN to_jsonb(checkout) || jsonb_build_object('created',true);
END $$;

CREATE FUNCTION public.confirm_fineopay_checkout(checkout_id uuid, business text, mode text, ref text, verified_amount integer)
RETURNS text LANGUAGE plpgsql SET search_path=public AS $$
DECLARE m missions%ROWTYPE; checkout jeko_checkouts%ROWTYPE; existing fineopay_receipts%ROWTYPE;
disposition text := 'review'; next_status text := 'review';
BEGIN
  SELECT * INTO checkout FROM jeko_checkouts WHERE id=checkout_id AND provider='fineopay';
  IF NOT FOUND THEN RAISE EXCEPTION 'fineopay_checkout_missing'; END IF;
  SELECT * INTO m FROM missions WHERE id=checkout.mission_id FOR UPDATE;
  SELECT * INTO checkout FROM jeko_checkouts WHERE id=checkout_id FOR UPDATE;
  IF checkout.provider_account IS DISTINCT FROM business OR checkout.provider_environment IS DISTINCT FROM mode
     OR checkout.amount IS DISTINCT FROM verified_amount OR ref IS NULL OR length(ref)>128 OR length(ref)<1 THEN
    RAISE EXCEPTION 'fineopay_transaction_mismatch';
  END IF;

  -- Hold a reference-scoped lock as well as the mission lock for cross-mission replay.
  PERFORM pg_advisory_xact_lock(hashtextextended(business||':'||mode||':'||ref,0));
  SELECT * INTO existing FROM fineopay_receipts WHERE business_code=business AND environment=mode AND reference=ref;
  IF FOUND THEN
    IF existing.checkout_id IS DISTINCT FROM checkout.id THEN RAISE EXCEPTION 'fineopay_reference_reuse'; END IF;
    RETURN CASE WHEN existing.disposition='confirmed' THEN 'paid'
      WHEN existing.disposition='duplicate' THEN checkout.status ELSE 'review' END;
  END IF;

  IF checkout.status='paid' OR EXISTS (
      SELECT 1 FROM jeko_checkouts other WHERE other.mission_id=m.id AND other.id<>checkout.id AND other.status IN ('paid','review')
    ) OR EXISTS (SELECT 1 FROM fineopay_receipts r WHERE r.checkout_id=checkout.id) THEN
    disposition := 'duplicate';
    next_status := checkout.status;
  ELSIF checkout.status IN ('creating','pending') AND m.is_test IS NOT DISTINCT FROM (mode='sandbox')
     AND ((checkout.urgent_before_matching AND m.status IN ('diagnostic','matching') AND m.artisan_id IS NULL)
       OR (NOT checkout.urgent_before_matching AND m.status='negotiation' AND m.provider_accepted_at IS NOT NULL AND m.price_confirmed_version IS NOT NULL))
     AND checkout.quote_revision = (get_client_quote(m.id,m.client_id)->>'quote_revision')
     AND NOT EXISTS(SELECT 1 FROM transactions WHERE mission_id=m.id AND status IN ('escrow','released'))
     AND NOT EXISTS(SELECT 1 FROM payment_simulations WHERE mission_id=m.id) THEN
    PERFORM set_config('afrione.workflow_actor',m.client_id::text,true);
    UPDATE jeko_checkouts SET status='paid' WHERE id=checkout.id;
    UPDATE missions SET status='payment',
      mode=CASE WHEN checkout.urgent_before_matching THEN 'urgent' ELSE m.mode END,
      workflow_revision=workflow_revision+1, updated_at=now() WHERE id=m.id;
    INSERT INTO mission_events(mission_id,actor_id,action,previous_status,next_status,details)
    VALUES(m.id,m.client_id,'pay_fineopay',m.status,'payment',
      jsonb_build_object('checkout_id',checkout.id,'amount',checkout.amount,'sandbox',mode='sandbox'));
    disposition := 'confirmed'; next_status := 'paid';
  ELSIF checkout.status IN ('creating','pending') THEN
    UPDATE jeko_checkouts SET status='review' WHERE id=checkout.id;
  END IF;

  INSERT INTO fineopay_receipts(business_code,environment,reference,checkout_id,amount,disposition)
  VALUES(business,mode,ref,checkout.id,verified_amount,disposition);
  RETURN next_status;
END $$;

REVOKE ALL ON FUNCTION public.reserve_fineopay_link(uuid,uuid,text,text,text,boolean),
  public.confirm_fineopay_checkout(uuid,text,text,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_fineopay_link(uuid,uuid,text,text,text,boolean),
  public.confirm_fineopay_checkout(uuid,text,text,text,integer) TO service_role;
REVOKE ALL ON FUNCTION public.confirm_jeko_checkout(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_jeko_checkout(uuid,text) TO service_role;
COMMIT;
