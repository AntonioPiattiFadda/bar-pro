-- =============================================================================
-- Migración: Schema de empleados
-- Fecha: 2026-04-01
-- =============================================================================

-- =============================================================================
-- 1. employee_details
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.employee_details (
  user_id         uuid        PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  job_position    text,
  contract_start  date,
  contract_end    date,
  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now()
);

ALTER TABLE public.employee_details OWNER TO postgres;

-- Trigger updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_employee_details_updated_at
  BEFORE UPDATE ON public.employee_details
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- RLS
ALTER TABLE public.employee_details ENABLE ROW LEVEL SECURITY;

CREATE POLICY "employee_details_select" ON public.employee_details
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = employee_details.user_id
        AND u.organization_id = (SELECT public.current_organization_id())
    )
    OR (SELECT auth.uid()) IN (
      SELECT id FROM public.users WHERE role = 'SUPERADMIN'
    )
  );

CREATE POLICY "employee_details_insert" ON public.employee_details
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = employee_details.user_id
        AND u.organization_id = (SELECT public.current_organization_id())
    )
    OR (SELECT auth.uid()) IN (
      SELECT id FROM public.users WHERE role = 'SUPERADMIN'
    )
  );

CREATE POLICY "employee_details_update" ON public.employee_details
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = employee_details.user_id
        AND u.organization_id = (SELECT public.current_organization_id())
    )
    OR (SELECT auth.uid()) IN (
      SELECT id FROM public.users WHERE role = 'SUPERADMIN'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = employee_details.user_id
        AND u.organization_id = (SELECT public.current_organization_id())
    )
    OR (SELECT auth.uid()) IN (
      SELECT id FROM public.users WHERE role = 'SUPERADMIN'
    )
  );

CREATE POLICY "employee_details_delete" ON public.employee_details
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = employee_details.user_id
        AND u.organization_id = (SELECT public.current_organization_id())
    )
    OR (SELECT auth.uid()) IN (
      SELECT id FROM public.users WHERE role = 'SUPERADMIN'
    )
  );


-- =============================================================================
-- 2. employee_schedules
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.employee_schedules (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid        NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  day_of_week     int         NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time      time        NOT NULL,
  end_time        time        NOT NULL,
  effective_from  date        NOT NULL DEFAULT current_date,
  effective_to    date,
  created_at      timestamptz DEFAULT now(),
  CONSTRAINT chk_schedule_times CHECK (start_time < end_time)
);

ALTER TABLE public.employee_schedules OWNER TO postgres;

CREATE INDEX idx_employee_schedules_user_id ON public.employee_schedules (user_id);

-- RLS
ALTER TABLE public.employee_schedules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "employee_schedules_select" ON public.employee_schedules
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = employee_schedules.user_id
        AND u.organization_id = (SELECT public.current_organization_id())
    )
    OR (SELECT auth.uid()) IN (
      SELECT id FROM public.users WHERE role = 'SUPERADMIN'
    )
  );

CREATE POLICY "employee_schedules_insert" ON public.employee_schedules
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = employee_schedules.user_id
        AND u.organization_id = (SELECT public.current_organization_id())
    )
    OR (SELECT auth.uid()) IN (
      SELECT id FROM public.users WHERE role = 'SUPERADMIN'
    )
  );

CREATE POLICY "employee_schedules_update" ON public.employee_schedules
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = employee_schedules.user_id
        AND u.organization_id = (SELECT public.current_organization_id())
    )
    OR (SELECT auth.uid()) IN (
      SELECT id FROM public.users WHERE role = 'SUPERADMIN'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = employee_schedules.user_id
        AND u.organization_id = (SELECT public.current_organization_id())
    )
    OR (SELECT auth.uid()) IN (
      SELECT id FROM public.users WHERE role = 'SUPERADMIN'
    )
  );

CREATE POLICY "employee_schedules_delete" ON public.employee_schedules
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = employee_schedules.user_id
        AND u.organization_id = (SELECT public.current_organization_id())
    )
    OR (SELECT auth.uid()) IN (
      SELECT id FROM public.users WHERE role = 'SUPERADMIN'
    )
  );


-- =============================================================================
-- 3. employee_biometrics
-- =============================================================================

CREATE TYPE public.biometric_type_enum AS ENUM ('FINGERPRINT', 'CARD', 'FACE');

CREATE TABLE IF NOT EXISTS public.employee_biometrics (
  id              uuid                        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid                        NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  biometric_type  public.biometric_type_enum  NOT NULL,
  biometric_data  text,                       -- template/hash cifrado del dato biométrico
  is_active       boolean                     DEFAULT true,
  created_at      timestamptz                 DEFAULT now()
);

ALTER TABLE public.employee_biometrics OWNER TO postgres;

CREATE INDEX idx_employee_biometrics_user_id ON public.employee_biometrics (user_id);

-- RLS
ALTER TABLE public.employee_biometrics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "employee_biometrics_select" ON public.employee_biometrics
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = employee_biometrics.user_id
        AND u.organization_id = (SELECT public.current_organization_id())
    )
    OR (SELECT auth.uid()) IN (
      SELECT id FROM public.users WHERE role = 'SUPERADMIN'
    )
  );

CREATE POLICY "employee_biometrics_insert" ON public.employee_biometrics
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = employee_biometrics.user_id
        AND u.organization_id = (SELECT public.current_organization_id())
    )
    OR (SELECT auth.uid()) IN (
      SELECT id FROM public.users WHERE role = 'SUPERADMIN'
    )
  );

CREATE POLICY "employee_biometrics_update" ON public.employee_biometrics
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = employee_biometrics.user_id
        AND u.organization_id = (SELECT public.current_organization_id())
    )
    OR (SELECT auth.uid()) IN (
      SELECT id FROM public.users WHERE role = 'SUPERADMIN'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = employee_biometrics.user_id
        AND u.organization_id = (SELECT public.current_organization_id())
    )
    OR (SELECT auth.uid()) IN (
      SELECT id FROM public.users WHERE role = 'SUPERADMIN'
    )
  );

CREATE POLICY "employee_biometrics_delete" ON public.employee_biometrics
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = employee_biometrics.user_id
        AND u.organization_id = (SELECT public.current_organization_id())
    )
    OR (SELECT auth.uid()) IN (
      SELECT id FROM public.users WHERE role = 'SUPERADMIN'
    )
  );

