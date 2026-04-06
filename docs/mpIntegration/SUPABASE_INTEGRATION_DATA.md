# Integration Credentials — Schema y RPCs

## Resumen de tablas

| Tabla | Contenido | Scope |
|---|---|---|
| `integration_credentials` | `access_token` + `user_id` encriptados | Por location + tipo (QR / POINT) |
| `mp_pos_config` | Config no-sensible de una caja | Por caja (N terminales pueden compartirla) |
| `mp_pos_config_terminals` | Join: qué terminales usa cada pos_config | N:M |
| `locations` | `mp_store_id`, `mp_store_external_id` | Por location |

```
organizations (1)
  └── locations (N)
        ├── mp_store_id, mp_store_external_id      ← guardado en locations
        ├── integration_credentials (hasta 2)      ← una por tipo: QR y/o POINT
        │     ├── type: "QR" | "POINT"
        │     └── credentials_encrypted: { access_token, user_id }
        └── mp_pos_config (N)                      ← una por caja
              ├── mp_credential_id → integration_credentials
              ├── name: "QR" | "POINT"              ← tipo en DB como name
              ├── mp_pos_id, mp_pos_external_id
              ├── mp_qr_uuid, mp_qr_image_url
              └── mp_point_device_id
                    └── mp_pos_config_terminals (N) ← terminales asociadas
                          └── terminal_id
```

---

## Requisitos previos

- Extensión `pgcrypto` habilitada (schema `extensions`)
- Extensión `supabase_vault` habilitada (schema `vault`)
- Secret creado en Vault:

```sql
SELECT vault.create_secret(
    'REEMPLAZAR-CON-KEY-DE-32-CHARS-MIN',
    'integration_credentials_key',
    'Key for encrypting integration credentials'
);
```

---

## Tabla `integration_credentials`

```sql
-- Múltiples por location, una por (location_id, provider, type)
CREATE TABLE IF NOT EXISTS public.integration_credentials (
    credential_id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    organization_id      uuid   NOT NULL REFERENCES public.organizations(organization_id),
    location_id          bigint REFERENCES public.locations(location_id),
    provider             text   NOT NULL,                    -- 'MERCADOPAGO', 'AFIP'
    type                 text   NOT NULL DEFAULT 'QR',       -- 'QR' | 'POINT'
    credentials_encrypted bytea NOT NULL,
    is_active            boolean DEFAULT true NOT NULL,
    created_at           timestamptz DEFAULT now() NOT NULL,
    updated_at           timestamptz DEFAULT now()
);
```

---

## Tabla `mp_pos_config`

```sql
CREATE TABLE IF NOT EXISTS public.mp_pos_config (
    mp_pos_config_id     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    organization_id      uuid   NOT NULL REFERENCES public.organizations(organization_id),
    mp_credential_id     bigint REFERENCES public.integration_credentials(credential_id),
    name                 text   NOT NULL,           -- "QR" o "POINT"
    type                 text,                      -- columna en migración
    color                text,
    mp_pos_id            text,
    mp_pos_external_id   text NOT NULL,
    mp_qr_uuid           text,
    mp_qr_image_url      text,
    mp_point_device_id   text,
    is_default           boolean DEFAULT false NOT NULL,
    is_active            boolean DEFAULT true  NOT NULL,
    created_at           timestamptz DEFAULT now() NOT NULL,
    updated_at           timestamptz DEFAULT now(),
    deleted_at           timestamptz
);
```

---

## Tabla `mp_pos_config_terminals`

```sql
CREATE TABLE IF NOT EXISTS public.mp_pos_config_terminals (
    id                   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    mp_pos_config_id     bigint NOT NULL REFERENCES public.mp_pos_config(mp_pos_config_id) ON DELETE CASCADE,
    terminal_id          bigint NOT NULL REFERENCES public.terminals(terminal_id),
    UNIQUE (mp_pos_config_id, terminal_id)
);
```

---

## Campos de store en `locations`

```sql
ALTER TABLE public.locations
    ADD COLUMN IF NOT EXISTS mp_store_id          text,
    ADD COLUMN IF NOT EXISTS mp_store_external_id text,
    ADD COLUMN IF NOT EXISTS mp_credential_id     bigint REFERENCES public.integration_credentials(credential_id);
```

---

## RPC: Guardar / actualizar credencial (`upsert_integration_credential`)

```sql
CREATE OR REPLACE FUNCTION public.upsert_integration_credential(
    p_organization_id uuid,
    p_location_id     bigint,
    p_provider        text,
    p_type            text,       -- 'QR' | 'POINT'
    p_credentials     jsonb,      -- { "access_token": "...", "user_id": "..." }
    p_credential_id   bigint DEFAULT NULL
)
RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public
AS $$
DECLARE
    v_key text;
    v_id  bigint;
BEGIN
    IF (SELECT role FROM users WHERE id = auth.uid()) NOT IN ('OWNER', 'MANAGER') THEN
        RAISE EXCEPTION 'Acceso denegado';
    END IF;

    SELECT decrypted_secret INTO v_key
    FROM vault.decrypted_secrets WHERE name = 'integration_credentials_key';
    IF v_key IS NULL THEN RAISE EXCEPTION 'Encryption key not found in vault'; END IF;

    IF p_credential_id IS NOT NULL THEN
        UPDATE integration_credentials SET
            credentials_encrypted = extensions.pgp_sym_encrypt(p_credentials::text, v_key),
            updated_at = now()
        WHERE credential_id = p_credential_id
        RETURNING credential_id INTO v_id;
    ELSE
        INSERT INTO integration_credentials
            (organization_id, location_id, provider, type, credentials_encrypted)
        VALUES
            (p_organization_id, p_location_id, p_provider, p_type,
             extensions.pgp_sym_encrypt(p_credentials::text, v_key))
        RETURNING credential_id INTO v_id;
    END IF;

    RETURN v_id;
END;
$$;
```

---

## RPC: Leer secrets de una credencial (`get_mp_credential_secrets`)

```sql
CREATE OR REPLACE FUNCTION public.get_mp_credential_secrets(
    p_credential_id bigint
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public
AS $$
DECLARE
    v_key  text;
    v_data jsonb;
BEGIN
    SELECT decrypted_secret INTO v_key
    FROM vault.decrypted_secrets WHERE name = 'integration_credentials_key';

    SELECT extensions.pgp_sym_decrypt(credentials_encrypted, v_key)::jsonb
    INTO v_data
    FROM integration_credentials
    WHERE credential_id = p_credential_id AND is_active = true;

    RETURN v_data;
END;
$$;
```

---

## RPC: Guardar / actualizar pos_config (`upsert_mp_pos_config`)

```sql
CREATE OR REPLACE FUNCTION public.upsert_mp_pos_config(
    p_organization_id       uuid,
    p_terminal_ids          int[],
    p_name                  text,           -- "QR" | "POINT"
    p_color                 text    DEFAULT NULL,
    p_mp_pos_external_id    text    DEFAULT NULL,
    p_mp_credential_id      int     DEFAULT NULL,
    p_mp_pos_id             text    DEFAULT NULL,
    p_mp_qr_uuid            text    DEFAULT NULL,
    p_mp_qr_image_url       text    DEFAULT NULL,
    p_mp_point_device_id    text    DEFAULT NULL,
    p_mp_pos_config_id      int     DEFAULT NULL
)
RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public
AS $$
DECLARE
    v_id int;
BEGIN
    IF p_mp_pos_config_id IS NOT NULL THEN
        UPDATE mp_pos_config SET
            name                = p_name,
            color               = p_color,
            mp_pos_external_id  = COALESCE(p_mp_pos_external_id, mp_pos_external_id),
            mp_credential_id    = COALESCE(p_mp_credential_id, mp_credential_id),
            mp_pos_id           = COALESCE(p_mp_pos_id, mp_pos_id),
            mp_qr_uuid          = COALESCE(p_mp_qr_uuid, mp_qr_uuid),
            mp_qr_image_url     = COALESCE(p_mp_qr_image_url, mp_qr_image_url),
            mp_point_device_id  = COALESCE(p_mp_point_device_id, mp_point_device_id),
            updated_at          = now()
        WHERE mp_pos_config_id = p_mp_pos_config_id
        RETURNING mp_pos_config_id INTO v_id;
    ELSE
        INSERT INTO mp_pos_config (
            organization_id, name, color, mp_pos_external_id,
            mp_credential_id, mp_pos_id, mp_qr_uuid, mp_qr_image_url, mp_point_device_id
        ) VALUES (
            p_organization_id, p_name, p_color, p_mp_pos_external_id,
            p_mp_credential_id, p_mp_pos_id, p_mp_qr_uuid, p_mp_qr_image_url, p_mp_point_device_id
        )
        RETURNING mp_pos_config_id INTO v_id;
    END IF;

    -- Sync terminal associations
    DELETE FROM mp_pos_config_terminals WHERE mp_pos_config_id = v_id;
    INSERT INTO mp_pos_config_terminals (mp_pos_config_id, terminal_id)
    SELECT v_id, unnest(p_terminal_ids)
    WHERE array_length(p_terminal_ids, 1) > 0;

    RETURN v_id;
END;
$$;
```

---

## RPC: Guardar store en location (`update_location_mp_store`)

```sql
CREATE OR REPLACE FUNCTION public.update_location_mp_store(
    p_location_id          bigint,
    p_mp_store_id          text,
    p_mp_store_external_id text,
    p_mp_credential_id     bigint DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public
AS $$
BEGIN
    UPDATE locations SET
        mp_store_id          = p_mp_store_id,
        mp_store_external_id = p_mp_store_external_id,
        mp_credential_id     = COALESCE(p_mp_credential_id, mp_credential_id),
        updated_at           = now()
    WHERE location_id = p_location_id;
END;
$$;
```

---

## Seguridad

| Capa | Detalle |
|---|---|
| **Encriptación** | PGP simétrico vía `pgcrypto`, key en Vault — solo `access_token` + `user_id` |
| **RLS `integration_credentials`** | SELECT: org entera; INSERT/UPDATE: OWNER/MANAGER |
| **RLS `mp_pos_config`** | SELECT: org entera; INSERT/UPDATE: OWNER/MANAGER |
| **`get_mp_credential_secrets`** | No valida rol — confía en RLS para el SELECT |
| **`(SELECT auth.uid())`** | Evaluado una sola vez por query (RLS performance) |
| **SECURITY DEFINER** | RPCs corren con permisos del creador; usuario no accede al Vault directamente |
