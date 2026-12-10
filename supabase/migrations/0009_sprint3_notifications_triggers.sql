-- =====================================================================
-- CENTRA — Sprint 3 / 0009: Trigger Notifikasi @mention & Status Blocked
-- Menjamin notifikasi persisten di tabel public.notifications meskipun
-- dipicu langsung dari SQL/RPC atau lapisan aplikasi.
-- =====================================================================

BEGIN;

-- 1. Trigger notifikasi otomatis saat status tugas diubah menjadi 'blocked'
CREATE OR REPLACE FUNCTION public.tasks_notify_on_blocked() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_targets uuid[];
  v_body text;
BEGIN
  IF NEW.status = 'blocked' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'blocked') THEN
    v_body := COALESCE(
      NULLIF(btrim(NEW.blocker_reason), ''),
      'Tugas berstatus Blocked dan memerlukan tindak lanjut.'
    ) || ' — ' || NEW.title;

    -- Kumpulkan target: Ketua Pelaksana, Pembina, Admin, serta creator/reporter jika berbeda
    SELECT COALESCE(array_agg(DISTINCT u.id), '{}'::uuid[])
    INTO v_targets
    FROM (
      SELECT p.id
      FROM public.profiles p
      WHERE p.is_active = true
        AND p.role_code IN ('ketua', 'pembina', 'admin')
      UNION
      SELECT NEW.created_by WHERE NEW.created_by IS NOT NULL
      UNION
      SELECT NEW.reporter_id WHERE NEW.reporter_id IS NOT NULL
    ) u
    WHERE u.id IS NOT NULL
      AND u.id <> COALESCE(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid);

    IF array_length(v_targets, 1) > 0 THEN
      PERFORM public.notify_users(
        v_targets,
        'Eskalasi Tugas Blocked',
        v_body,
        '/tasks'
      );
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS tasks_notify_blocked ON public.tasks;
CREATE TRIGGER tasks_notify_blocked
  AFTER INSERT OR UPDATE OF status, blocker_reason ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.tasks_notify_on_blocked();

-- 2. Trigger notifikasi otomatis saat @mention terdeteksi pada komentar tugas
CREATE OR REPLACE FUNCTION public.task_comments_notify_on_mention() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_text text;
  v_handles text[];
  v_targets uuid[];
  v_task_title text;
BEGIN
  v_text := COALESCE(NEW.body, NEW.content, '');
  SELECT COALESCE(array_agg(DISTINCT lower(m[1])), '{}'::text[])
  INTO v_handles
  FROM regexp_matches(v_text, '@([a-zA-Z0-9._-]+)', 'g') AS m;

  IF array_length(v_handles, 1) > 0 THEN
    SELECT title INTO v_task_title FROM public.tasks WHERE id = NEW.task_id;

    SELECT COALESCE(array_agg(DISTINCT p.id), '{}'::uuid[])
    INTO v_targets
    FROM public.profiles p
    WHERE p.is_active = true
      AND p.id <> COALESCE(NEW.author_id, auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid)
      AND (
        lower(split_part(COALESCE(p.email, ''), '@', 1)) = ANY(v_handles)
        OR lower(replace(COALESCE(p.full_name, ''), ' ', '')) = ANY(v_handles)
        OR lower(replace(COALESCE(p.full_name, ''), ' ', '.')) = ANY(v_handles)
        OR lower(replace(COALESCE(p.full_name, ''), ' ', '_')) = ANY(v_handles)
      );

    IF array_length(v_targets, 1) > 0 THEN
      PERFORM public.notify_users(
        v_targets,
        'Anda Disebutkan (@mention) di Diskusi Tugas',
        COALESCE(v_task_title, 'Diskusi Tugas') || ': ' || left(v_text, 140),
        '/tasks'
      );
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS task_comments_notify_mention ON public.task_comments;
CREATE TRIGGER task_comments_notify_mention
  AFTER INSERT ON public.task_comments
  FOR EACH ROW EXECUTE FUNCTION public.task_comments_notify_on_mention();

COMMIT;
