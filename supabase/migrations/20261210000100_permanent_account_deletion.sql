BEGIN;

-- Storage can check RLS before an upload starts and persist its metadata
-- later with an elevated role. Lock the account on the actual write too.
CREATE FUNCTION private.guard_account_storage_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  storage_row jsonb := pg_catalog.to_jsonb(NEW);
  associated_user uuid;
BEGIN
  FOR associated_user IN
    SELECT DISTINCT value::uuid
    FROM pg_catalog.unnest(ARRAY[
      storage_row->>'owner_id',
      storage_row->>'owner',
      CASE WHEN storage_row->>'bucket_id' = 'profile-avatars'
        AND pg_catalog.strpos(storage_row->>'name', '/') > 0
        THEN pg_catalog.split_part(storage_row->>'name', '/', 1)
      END
    ]) AS association(value)
    WHERE value ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    ORDER BY 1
  LOOP
    PERFORM 1 FROM auth.users WHERE id = associated_user FOR KEY SHARE;
    IF NOT FOUND THEN
      RAISE EXCEPTION USING ERRCODE = 'PDT01', MESSAGE = 'Account Storage requires manual review';
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION private.guard_account_storage_write() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER guard_account_storage_object_write
AFTER INSERT OR UPDATE ON storage.objects
FOR EACH ROW EXECUTE FUNCTION private.guard_account_storage_write();

CREATE TRIGGER guard_account_storage_bucket_write
AFTER INSERT OR UPDATE ON storage.buckets
FOR EACH ROW EXECUTE FUNCTION private.guard_account_storage_write();

-- The baseline avatar policy checks only the folder. The ordinary Remove
-- picture action also needs a recorded owner with no conflicting legacy owner.
CREATE POLICY "Avatar removal requires recorded ownership"
ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated
USING (
  bucket_id <> 'profile-avatars'
  OR (
    COALESCE(owner_id, owner::text) = (SELECT auth.uid())::text
    AND (owner IS NULL OR owner = (SELECT auth.uid()))
  )
);

CREATE FUNCTION private.account_has_storage(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM storage.objects AS o
    WHERE pg_catalog.lower(o.owner_id) = p_user_id::text
       OR o.owner = p_user_id
       OR (o.bucket_id = 'profile-avatars' AND pg_catalog.lower(o.name) LIKE (p_user_id::text || '/%'))
  ) OR EXISTS (
    SELECT 1 FROM storage.buckets AS b
    WHERE pg_catalog.lower(pg_catalog.to_jsonb(b)->>'owner_id') = p_user_id::text
       OR pg_catalog.to_jsonb(b)->>'owner' = p_user_id::text
  );
$$;

REVOKE EXECUTE ON FUNCTION private.account_has_storage(uuid) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.permanently_delete_account(
  p_user_id uuid,
  p_session_id uuid,
  p_finalize boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
SET lock_timeout = '5s'
AS $$
DECLARE
  affected_requests uuid[];
BEGIN
  IF p_finalize IS TRUE THEN
    -- The inventory needs a fresh snapshot if a Storage write commits while
    -- we wait for the Auth row lock.
    IF pg_catalog.current_setting('transaction_isolation') <> 'read committed' THEN
      RETURN pg_catalog.jsonb_build_object('status', 'storage_review');
    END IF;

    BEGIN
      PERFORM 1 FROM auth.users WHERE id = p_user_id FOR UPDATE;
    EXCEPTION WHEN lock_not_available THEN
      RETURN pg_catalog.jsonb_build_object('status', 'storage_review');
    END;

    -- Block new records referencing this profile until the cascade commits.
    PERFORM 1 FROM public.profiles WHERE id = p_user_id FOR UPDATE;
    PERFORM 1 FROM auth.sessions WHERE id = p_session_id AND user_id = p_user_id FOR UPDATE;
  ELSE
    PERFORM 1 FROM auth.sessions WHERE id = p_session_id AND user_id = p_user_id;
  END IF;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('status', 'session_ended');
  END IF;

  -- Recheck Storage in the final transaction as well as in preflight. Never
  -- hand paths to the caller for removal. A path can be replaced or assigned
  -- another owner before the Storage API acts on it.
  IF private.account_has_storage(p_user_id) THEN
    RETURN pg_catalog.jsonb_build_object('status', 'storage_review');
  END IF;

  IF p_finalize IS NOT TRUE THEN
    RETURN pg_catalog.jsonb_build_object('status', 'ready');
  END IF;

  -- The existing INSERT trigger updates these rows. Taking the same row
  -- locks before deletion makes the recount safe alongside new prayers.
  SELECT ARRAY(
    SELECT r.id
    FROM public.prayer_requests AS r
    WHERE r.user_id <> p_user_id
      AND EXISTS (
        SELECT 1 FROM public.prayer_interactions AS i
        WHERE i.request_id = r.id AND i.user_id = p_user_id
      )
    ORDER BY r.id
    FOR NO KEY UPDATE OF r
  ) INTO affected_requests;

  -- Remove notifications whose exact source is about to be cascaded away.
  DELETE FROM public.notifications AS n USING public.prayer_comments AS c
  WHERE n.type = 'comment' AND n.source_id = c.id AND n.request_id = c.request_id
    AND c.user_id = p_user_id;

  DELETE FROM public.notifications AS n USING public.prayer_interactions AS i
  WHERE n.type = 'prayer' AND n.source_id = i.id AND n.request_id = i.request_id
    AND i.user_id = p_user_id;

  -- Clean any existing dangling sources attributable to this actor while
  -- actor_id still identifies them. Preserve unrelated historical rows.
  DELETE FROM public.notifications AS n
  WHERE n.actor_id = p_user_id AND (
    (n.type = 'comment' AND NOT EXISTS (
      SELECT 1 FROM public.prayer_comments AS c
      WHERE c.id = n.source_id AND c.request_id = n.request_id
    )) OR (n.type = 'prayer' AND NOT EXISTS (
      SELECT 1 FROM public.prayer_interactions AS i
      WHERE i.id = n.source_id AND i.request_id = n.request_id
    ))
  );

  -- Hard deletion cascades to the profile, its records, and Auth sessions.
  DELETE FROM auth.users WHERE id = p_user_id;
  IF NOT FOUND OR EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id)
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = p_user_id)
    OR EXISTS (SELECT 1 FROM auth.sessions WHERE user_id = p_user_id) THEN
    RAISE EXCEPTION 'Account deletion could not be verified';
  END IF;

  UPDATE public.prayer_requests AS r
  SET prayed_count = (
    SELECT count(*)::integer FROM public.prayer_interactions AS i WHERE i.request_id = r.id
  )
  WHERE r.id = ANY(affected_requests);

  -- Roll back if anything unexpected appears during the cascade.
  IF private.account_has_storage(p_user_id) THEN
    RAISE EXCEPTION USING ERRCODE = 'PDT01', MESSAGE = 'Account Storage requires manual review';
  END IF;

  RETURN pg_catalog.jsonb_build_object('status', 'deleted');
END;
$$;

REVOKE EXECUTE ON FUNCTION public.permanently_delete_account(uuid, uuid, boolean)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.permanently_delete_account(uuid, uuid, boolean) TO service_role;

COMMIT;
