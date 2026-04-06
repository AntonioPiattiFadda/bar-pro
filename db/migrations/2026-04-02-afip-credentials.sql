-- ============================================================
-- AFIP Credentials
-- Tabla para credenciales AFIP por organización.
-- El certificado y clave privada se guardan encriptados.
-- Solo accesible vía RPC con security definer.
-- ============================================================

-- Habilitar pgcrypto si no está habilitado
create extension if not exists pgcrypto;

-- Tabla de credenciales AFIP
create table if not exists afip_credentials (
  id                uuid primary key default gen_random_uuid(),
  organization_id   uuid not null references organizations(organization_id) on delete cascade,
  cuit              text not null,
  certificate_enc   text not null,
  private_key_enc   text not null,
  punto_de_venta    integer not null,
  condicion_fiscal  text not null check (condicion_fiscal in ('RESPONSABLE_INSCRIPTO', 'MONOTRIBUTISTA')),
  environment       text not null default 'testing' check (environment in ('testing', 'production')),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (organization_id)
);

-- RLS: sin acceso directo desde el cliente — solo vía RPC
alter table afip_credentials enable row level security;

-- ============================================================
-- RPC: upsert_afip_credentials
-- Encripta y guarda las credenciales AFIP de una organización.
-- También actualiza organizations.afip_id con el CUIT.
-- ============================================================
create or replace function upsert_afip_credentials(
  p_organization_id   uuid,
  p_cuit              text,
  p_certificate       text,
  p_private_key       text,
  p_punto_de_venta    integer,
  p_condicion_fiscal  text,
  p_environment       text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_key text;
begin
  -- Usar la misma clave de encriptación que los otros credentials
  v_key := current_setting('app.settings.jwt_secret', true);

  insert into afip_credentials (
    organization_id,
    cuit,
    certificate_enc,
    private_key_enc,
    punto_de_venta,
    condicion_fiscal,
    environment
  )
  values (
    p_organization_id,
    p_cuit,
    pgp_sym_encrypt(p_certificate, v_key),
    pgp_sym_encrypt(p_private_key, v_key),
    p_punto_de_venta,
    p_condicion_fiscal,
    p_environment
  )
  on conflict (organization_id) do update set
    cuit              = excluded.cuit,
    certificate_enc   = excluded.certificate_enc,
    private_key_enc   = excluded.private_key_enc,
    punto_de_venta    = excluded.punto_de_venta,
    condicion_fiscal  = excluded.condicion_fiscal,
    environment       = excluded.environment,
    updated_at        = now();

  -- Marcar la organización como configurada con AFIP
  update organizations
  set afip_id = p_cuit
  where organization_id = p_organization_id;
end;
$$;

-- Dar permiso de ejecución al rol anon y authenticated
grant execute on function upsert_afip_credentials(uuid, text, text, text, integer, text, text)
  to anon, authenticated;
