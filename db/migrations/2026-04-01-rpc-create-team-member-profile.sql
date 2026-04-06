-- =============================================================================
-- RPC: create_team_member_profile
-- Fecha: 2026-04-01
-- Descripción: Inserta en users + employee_details en una sola transacción.
--   Se llama desde el frontend DESPUÉS de que auth.signUp() creó el auth user.
--   Si falla cualquier insert, Postgres hace rollback de ambos automáticamente,
--   evitando que queden auth users sin perfil en la DB.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.create_team_member_profile(
  p_user_id         uuid,
  p_email           text,
  p_full_name       text,
  p_role            text,
  p_organization_id uuid,
  p_phone           text     DEFAULT NULL,
  p_short_code      smallint DEFAULT NULL,
  p_job_position    text     DEFAULT NULL,
  p_contract_start  date     DEFAULT NULL,
  p_contract_end    date     DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.users (
    id, email, full_name, role, organization_id,
    phone, short_code, is_verified, created_at, updated_at, deleted_at
  ) VALUES (
    p_user_id,
    p_email,
    p_full_name,
    p_role::public.user_role_enum,
    p_organization_id,
    p_phone,
    p_short_code,
    false,
    now(),
    now(),
    null
  );

  INSERT INTO public.employee_details (
    user_id, job_position, contract_start, contract_end
  ) VALUES (
    p_user_id,
    p_job_position,
    p_contract_start,
    p_contract_end
  );
END;
$$;

ALTER FUNCTION public.create_team_member_profile(
  uuid, text, text, text, uuid, text, smallint, text, date, date
) OWNER TO postgres;

-- Solo usuarios autenticados pueden ejecutarla
REVOKE ALL ON FUNCTION public.create_team_member_profile(
  uuid, text, text, text, uuid, text, smallint, text, date, date
) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_team_member_profile(
  uuid, text, text, text, uuid, text, smallint, text, date, date
) TO authenticated;
