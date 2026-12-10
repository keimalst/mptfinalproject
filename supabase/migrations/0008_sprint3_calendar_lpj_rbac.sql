-- =====================================================================
-- CENTRA — Sprint 3 / 0008: Sinkronisasi Skema Sprint 3 (US-07, US-08, US-09, US-10)
-- Menyelaraskan tabel tasks, task_comments, event_milestones, audit_logs,
-- serta katalog RBAC permissions dengan skema inti 0001–0007.
-- =====================================================================

BEGIN;

-- 1. Seeding permissions Sprint 3 (Calendar & LPJ) + pemetaan ke role_code inti
INSERT INTO public.permissions (code, group_name, description) VALUES
  ('calendar:read',   'Kalender', 'Melihat jadwal milestone acara dan tenggat tugas lintas divisi'),
  ('calendar:manage', 'Kalender', 'Menambah, mengubah, dan menghapus milestone pada kalender kegiatan'),
  ('lpj:read',        'LPJ',      'Melihat ringkasan evaluasi dan data Laporan Pertanggungjawaban'),
  ('lpj:export',      'LPJ',      'Mengekspor dokumen & rekapitulasi Laporan Pertanggungjawaban (LPJ)')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_code, permission_code) VALUES
  -- Admin Sistem
  ('admin',   'calendar:read'),
  ('admin',   'calendar:manage'),
  ('admin',   'lpj:read'),
  ('admin',   'lpj:export'),
  -- Pembina Organisasi
  ('pembina', 'calendar:read'),
  ('pembina', 'lpj:read'),
  ('pembina', 'lpj:export'),
  -- Ketua Pelaksana
  ('ketua',   'calendar:read'),
  ('ketua',   'calendar:manage'),
  ('ketua',   'lpj:read'),
  ('ketua',   'lpj:export'),
  -- Kepala Divisi
  ('kadiv',   'calendar:read'),
  ('kadiv',   'calendar:manage'),
  ('kadiv',   'lpj:read'),
  ('kadiv',   'lpj:export'),
  -- Staff Panitia
  ('staff',   'calendar:read'),
  ('staff',   'lpj:read')
ON CONFLICT DO NOTHING;

-- 2. Perluasan enum task_status ('review', 'blocked') & task_priority ('urgent') secara idempotent
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'task_status' AND e.enumlabel = 'review'
  ) THEN
    ALTER TYPE public.task_status ADD VALUE 'review';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'task_status' AND e.enumlabel = 'blocked'
  ) THEN
    ALTER TYPE public.task_status ADD VALUE 'blocked';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'task_priority' AND e.enumlabel = 'urgent'
  ) THEN
    ALTER TYPE public.task_priority ADD VALUE 'urgent';
  END IF;
END $$;

-- 3. Penyelarasan kolom tabel public.tasks (blocker_reason, story_points, reporter_id)
ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS blocker_reason TEXT,
  ADD COLUMN IF NOT EXISTS story_points SMALLINT NOT NULL DEFAULT 1 CHECK (story_points BETWEEN 1 AND 13),
  ADD COLUMN IF NOT EXISTS reporter_id UUID REFERENCES public.profiles (id) ON DELETE SET NULL;

-- Sinkronisasi dua arah antara weight (skema inti 0001) & story_points (Sprint 3)
UPDATE public.tasks
SET story_points = LEAST(GREATEST(weight, 1), 13)
WHERE story_points = 1 AND weight IS NOT NULL AND weight <> 1;

UPDATE public.tasks
SET reporter_id = created_by
WHERE reporter_id IS NULL AND created_by IS NOT NULL;

CREATE OR REPLACE FUNCTION public.tasks_sync_weight_and_reporter() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.reporter_id IS NULL THEN
      NEW.reporter_id := COALESCE(NEW.created_by, auth.uid());
    END IF;
    IF NEW.created_by IS NULL THEN
      NEW.created_by := NEW.reporter_id;
    END IF;
    IF NEW.story_points IS NOT NULL AND NEW.story_points <> 1 AND NEW.weight = 1 THEN
      NEW.weight := LEAST(GREATEST(NEW.story_points, 1), 5);
    ELSIF NEW.weight IS NOT NULL THEN
      NEW.story_points := LEAST(GREATEST(NEW.weight, 1), 13);
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.story_points IS DISTINCT FROM OLD.story_points THEN
      NEW.weight := LEAST(GREATEST(NEW.story_points, 1), 5);
    ELSIF NEW.weight IS DISTINCT FROM OLD.weight THEN
      NEW.story_points := LEAST(GREATEST(NEW.weight, 1), 13);
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS tasks_sync_fields ON public.tasks;
CREATE TRIGGER tasks_sync_fields
  BEFORE INSERT OR UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.tasks_sync_weight_and_reporter();

-- 4. Penyelarasan kolom tabel public.task_comments (mentions & alias content <-> body)
ALTER TABLE public.task_comments
  ADD COLUMN IF NOT EXISTS mentions TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS content TEXT;

UPDATE public.task_comments
SET content = body
WHERE content IS NULL AND body IS NOT NULL;

CREATE OR REPLACE FUNCTION public.task_comments_sync_body_content() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.body IS NULL AND NEW.content IS NOT NULL THEN
    NEW.body := NEW.content;
  ELSIF NEW.content IS NULL AND NEW.body IS NOT NULL THEN
    NEW.content := NEW.body;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS task_comments_sync_text ON public.task_comments;
CREATE TRIGGER task_comments_sync_text
  BEFORE INSERT OR UPDATE ON public.task_comments
  FOR EACH ROW EXECUTE FUNCTION public.task_comments_sync_body_content();

-- 5. Perluas constraint entity_type pada public.audit_logs agar mendukung Sprint 3
ALTER TABLE public.audit_logs
  DROP CONSTRAINT IF EXISTS audit_logs_entity_type_check;

ALTER TABLE public.audit_logs
  ADD CONSTRAINT audit_logs_entity_type_check
  CHECK (entity_type IN (
    'document', 'task', 'tasks', 'task_comments',
    'role', 'directive', 'event_milestones', 'lpj_reports'
  ));

-- 6. Tabel Central Event Calendar (public.event_milestones) + RLS selaras has_permission()
CREATE TABLE IF NOT EXISTS public.event_milestones (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title          TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 2 AND 200),
  description    TEXT,
  milestone_type TEXT NOT NULL DEFAULT 'deadline'
                 CHECK (milestone_type IN ('deadline', 'plenary', 'event_day', 'evaluation')),
  start_at       TIMESTAMPTZ NOT NULL,
  end_at         TIMESTAMPTZ,
  location       TEXT,
  division_id    UUID REFERENCES public.divisions (id) ON DELETE SET NULL,
  is_critical    BOOLEAN NOT NULL DEFAULT FALSE,
  created_by     UUID NOT NULL DEFAULT auth.uid() REFERENCES public.profiles (id) ON DELETE RESTRICT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_event_milestones_start_at ON public.event_milestones (start_at);
CREATE INDEX IF NOT EXISTS idx_event_milestones_division ON public.event_milestones (division_id);

DROP TRIGGER IF EXISTS event_milestones_updated_at ON public.event_milestones;
CREATE TRIGGER event_milestones_updated_at
  BEFORE UPDATE ON public.event_milestones
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.event_milestones ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can view milestones" ON public.event_milestones;
DROP POLICY IF EXISTS "Authorized roles can manage milestones" ON public.event_milestones;
DROP POLICY IF EXISTS event_milestones_select ON public.event_milestones;
DROP POLICY IF EXISTS event_milestones_insert ON public.event_milestones;
DROP POLICY IF EXISTS event_milestones_update ON public.event_milestones;
DROP POLICY IF EXISTS event_milestones_delete ON public.event_milestones;

CREATE POLICY event_milestones_select ON public.event_milestones
  FOR SELECT TO authenticated
  USING (public.has_permission('calendar:read'));

CREATE POLICY event_milestones_insert ON public.event_milestones
  FOR INSERT TO authenticated
  WITH CHECK (public.has_permission('calendar:manage'));

CREATE POLICY event_milestones_update ON public.event_milestones
  FOR UPDATE TO authenticated
  USING (public.has_permission('calendar:manage'))
  WITH CHECK (public.has_permission('calendar:manage'));

CREATE POLICY event_milestones_delete ON public.event_milestones
  FOR DELETE TO authenticated
  USING (public.has_permission('calendar:manage'));

REVOKE ALL ON public.event_milestones FROM anon;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'event_milestones'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.event_milestones;
    END IF;
  END IF;
END $$;

COMMIT;
