# AFIP Config Wizard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir que cada organización configure sus credenciales AFIP desde la página de organización, activando la integración de facturación electrónica.

**Architecture:** Un `AfipConfigDialog` de un solo paso (Dialog de shadcn/ui) se abre al hacer click en "+" de AFIP en `OrgIntegrationsCard`. Las credenciales se guardan en una nueva tabla `afip_credentials` en Supabase vía RPC (que encripta certificado y clave privada). Al guardar exitosamente, `organizations.afip_id` se actualiza con el CUIT, lo que hace que la card muestre estado "configurado".

**Tech Stack:** React, TypeScript, react-hook-form, Zod, TanStack Query (invalidación de cache), shadcn/ui Dialog, Supabase RPC

---

## File Map

**Create:**
- `db/migrations/2026-04-02-afip-credentials.sql` — tabla + RPC upsert (para correr en Supabase SQL Editor)
- `src/types/integrations/afip.ts` — tipos TypeScript para credenciales AFIP
- `src/validator/afip.ts` — schema Zod + tipos inferidos del formulario
- `src/service/afip.ts` — función de servicio que llama al RPC
- `src/components/afipIntegration/AfipConfigDialog.tsx` — dialog de configuración (formulario completo)

**Modify:**
- `src/components/admin/organization/OrgNodeGraph.tsx` — agregar estado `afipDialogOpen` y pasar handler a `OrgIntegrationsCard`

---

## Task 1: DB Migration

**Files:**
- Create: `db/migrations/2026-04-02-afip-credentials.sql`

- [ ] **Step 1: Escribir la migración SQL**

Crear el archivo con el siguiente contenido:

```sql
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
```

- [ ] **Step 2: Correr la migración en Supabase**

Ir al SQL Editor de Supabase y pegar + ejecutar el contenido del archivo.

Verificar que no haya errores. Si `app.settings.jwt_secret` no existe como setting, revisar qué clave usa el RPC `upsert_integration_credential` existente para sus encriptaciones y usar la misma.

- [ ] **Step 3: Verificar en Table Editor**

Confirmar que existe la tabla `afip_credentials` con todas las columnas.

Confirmar que la función `upsert_afip_credentials` aparece en Database → Functions.

---

## Task 2: Tipos TypeScript

**Files:**
- Create: `src/types/integrations/afip.ts`

- [ ] **Step 1: Crear el archivo de tipos**

```typescript
export type AfipCondicionFiscal = "RESPONSABLE_INSCRIPTO" | "MONOTRIBUTISTA";
export type AfipEnvironment = "testing" | "production";

/** Fila en la tabla afip_credentials (sin campos encriptados — solo metadatos). */
export interface AfipCredentials {
  id: string;
  organization_id: string;
  cuit: string;
  punto_de_venta: number;
  condicion_fiscal: AfipCondicionFiscal;
  environment: AfipEnvironment;
  created_at: string;
  updated_at: string;
}

/** Parámetros para llamar al RPC upsert_afip_credentials. */
export interface AfipCredentialsInput {
  organization_id: string;
  cuit: string;
  certificate: string;
  private_key: string;
  punto_de_venta: number;
  condicion_fiscal: AfipCondicionFiscal;
  environment: AfipEnvironment;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/types/integrations/afip.ts
git commit -m "feat(afip): add AFIP credential types"
```

---

## Task 3: Zod Schema y Validator

**Files:**
- Create: `src/validator/afip.ts`

- [ ] **Step 1: Crear el archivo de validación**

```typescript
import { z } from "zod";

const PEM_CERTIFICATE_REGEX = /-----BEGIN CERTIFICATE-----[\s\S]+-----END CERTIFICATE-----/;
const PEM_PRIVATE_KEY_REGEX = /-----BEGIN (RSA )?PRIVATE KEY-----[\s\S]+-----END (RSA )?PRIVATE KEY-----/;

export const afipConfigSchema = z.object({
  cuit: z
    .string()
    .min(1, "El CUIT es requerido")
    .regex(/^\d{11}$/, "El CUIT debe tener exactamente 11 dígitos numéricos"),
  condicion_fiscal: z.enum(["RESPONSABLE_INSCRIPTO", "MONOTRIBUTISTA"], {
    required_error: "La condición fiscal es requerida",
  }),
  punto_de_venta: z
    .number({ invalid_type_error: "El punto de venta es requerido" })
    .int("Debe ser un número entero")
    .min(1, "El punto de venta debe ser mayor a 0"),
  environment: z.enum(["testing", "production"]),
  certificate: z
    .string()
    .min(1, "El certificado es requerido")
    .refine((val) => PEM_CERTIFICATE_REGEX.test(val.trim()), {
      message: "El certificado debe ser un PEM válido (-----BEGIN CERTIFICATE-----...)",
    }),
  private_key: z
    .string()
    .min(1, "La clave privada es requerida")
    .refine((val) => PEM_PRIVATE_KEY_REGEX.test(val.trim()), {
      message: "La clave privada debe ser un PEM válido (-----BEGIN PRIVATE KEY-----...)",
    }),
});

export type AfipConfigFormValues = z.infer<typeof afipConfigSchema>;
```

- [ ] **Step 2: Commit**

```bash
git add src/validator/afip.ts
git commit -m "feat(afip): add Zod validation schema for AFIP config form"
```

---

## Task 4: Servicio Supabase

**Files:**
- Create: `src/service/afip.ts`

- [ ] **Step 1: Crear el archivo de servicio**

```typescript
import { supabase } from "./index";
import type { AfipCredentialsInput } from "@/types/integrations/afip";

/**
 * Guarda (o actualiza) las credenciales AFIP de una organización.
 * Llama al RPC upsert_afip_credentials que encripta certificado y clave privada,
 * y además actualiza organizations.afip_id con el CUIT.
 */
export const upsertAfipCredentials = async (input: AfipCredentialsInput): Promise<void> => {
  const { error } = await supabase.rpc("upsert_afip_credentials", {
    p_organization_id: input.organization_id,
    p_cuit: input.cuit,
    p_certificate: input.certificate,
    p_private_key: input.private_key,
    p_punto_de_venta: input.punto_de_venta,
    p_condicion_fiscal: input.condicion_fiscal,
    p_environment: input.environment,
  });

  if (error) throw new Error(error.message);
};
```

- [ ] **Step 2: Commit**

```bash
git add src/service/afip.ts
git commit -m "feat(afip): add service function to upsert AFIP credentials"
```

---

## Task 5: AfipConfigDialog Component

**Files:**
- Create: `src/components/afipIntegration/AfipConfigDialog.tsx`

- [ ] **Step 1: Crear el componente**

```tsx
import { useRef, useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, Upload, FileKey2, FileText, ExternalLink } from "lucide-react";
import arcaIcon from "@/assets/icons/arca_icon.png";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { afipConfigSchema, type AfipConfigFormValues } from "@/validator/afip";
import { upsertAfipCredentials } from "@/service/afip";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
}

// ── PEM file uploader ─────────────────────────────────────────────────────────
function PemUploader({
  label,
  icon: Icon,
  value,
  onChange,
  error,
  hidden,
}: {
  label: string;
  icon: React.ElementType;
  value: string;
  onChange: (val: string) => void;
  error?: string;
  hidden?: boolean;
}) {
  const [showKey, setShowKey] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const isSecret = hidden;

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => onChange((ev.target?.result as string) ?? "");
    reader.readAsText(file);
    // reset input so the same file can be re-uploaded if needed
    e.target.value = "";
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label className="text-xs flex items-center gap-1.5">
          <Icon className="h-3 w-3 text-gray-400" />
          {label}
        </Label>
        <div className="flex items-center gap-1">
          {isSecret && (
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              className="text-gray-400 hover:text-gray-600 transition-colors"
              title={showKey ? "Ocultar" : "Mostrar"}
            >
              {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-1 text-[10px] font-medium text-blue-600 hover:text-blue-700 transition-colors px-2 py-1 rounded-md hover:bg-blue-50"
          >
            <Upload className="h-3 w-3" />
            Subir archivo
          </button>
          <input ref={fileRef} type="file" accept=".crt,.key,.pem" className="hidden" onChange={handleFile} />
        </div>
      </div>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`Pegá el contenido PEM aquí o usá "Subir archivo"`}
        rows={4}
        className={`w-full rounded-md border border-input bg-background px-3 py-2 text-xs font-mono resize-none focus:outline-none focus:ring-2 focus:ring-ring transition-colors ${
          isSecret && !showKey ? "text-transparent bg-gray-50 selection:bg-transparent" : ""
        } ${error ? "border-destructive" : ""}`}
        spellCheck={false}
        autoComplete="off"
      />
      {error && <p className="text-[10px] text-destructive">{error}</p>}
    </div>
  );
}

// ── Main dialog ───────────────────────────────────────────────────────────────
export const AfipConfigDialog = ({ open, onOpenChange, orgId }: Props) => {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<AfipConfigFormValues>({
    resolver: zodResolver(afipConfigSchema),
    defaultValues: {
      environment: "testing",
      condicion_fiscal: "RESPONSABLE_INSCRIPTO",
      certificate: "",
      private_key: "",
    },
  });

  const certificate = watch("certificate");
  const privateKey = watch("private_key");

  const onSubmit = async (values: AfipConfigFormValues) => {
    setServerError(null);
    try {
      await upsertAfipCredentials({
        organization_id: orgId,
        cuit: values.cuit,
        certificate: values.certificate.trim(),
        private_key: values.private_key.trim(),
        punto_de_venta: values.punto_de_venta,
        condicion_fiscal: values.condicion_fiscal,
        environment: values.environment,
      });
      // Refrescar org tree para que OrgIntegrationsCard muestre estado configurado
      await queryClient.invalidateQueries({ queryKey: ["superadmin-org-tree", orgId] });
      onOpenChange(false);
    } catch (e: unknown) {
      setServerError(e instanceof Error ? e.message : "Error al guardar las credenciales");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-sm">
            <img src={arcaIcon} alt="AFIP" className="h-5 w-auto" />
            Configurar integración AFIP
          </DialogTitle>
        </DialogHeader>

        {/* Instrucciones */}
        <div className="rounded-lg bg-blue-50 border border-blue-100 px-3 py-2.5 space-y-1">
          <p className="text-[11px] font-semibold text-blue-800">¿Cómo obtengo el certificado?</p>
          <ol className="text-[10px] text-blue-700 space-y-0.5 list-decimal list-inside">
            <li>Ingresá a AFIP con tu CUIT y Clave Fiscal</li>
            <li>Ir a <span className="font-mono">Administrador de Relaciones → Administración de Certificados Digitales</span></li>
            <li>Crear certificado para el servicio <span className="font-mono">wsfe</span></li>
            <li>Descargar el <span className="font-mono">.crt</span> y el <span className="font-mono">.key</span></li>
          </ol>
          <a
            href="https://auth.afip.gob.ar/contribuyente_/login.xhtml"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[10px] font-medium text-blue-600 hover:underline mt-1"
          >
            <ExternalLink className="h-3 w-3" />
            Abrir portal AFIP
          </a>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mt-1">
          {/* CUIT */}
          <div className="space-y-1.5">
            <Label className="text-xs">CUIT</Label>
            <Input
              {...register("cuit")}
              placeholder="20123456789"
              maxLength={11}
              className="h-8 text-sm font-mono"
            />
            {errors.cuit && <p className="text-[10px] text-destructive">{errors.cuit.message}</p>}
          </div>

          {/* Condición fiscal + Punto de venta */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Condición fiscal</Label>
              <Controller
                name="condicion_fiscal"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="RESPONSABLE_INSCRIPTO" className="text-xs">Resp. Inscripto</SelectItem>
                      <SelectItem value="MONOTRIBUTISTA" className="text-xs">Monotributista</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.condicion_fiscal && (
                <p className="text-[10px] text-destructive">{errors.condicion_fiscal.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Punto de venta</Label>
              <Input
                type="number"
                min={1}
                placeholder="1"
                className="h-8 text-sm"
                {...register("punto_de_venta", { valueAsNumber: true })}
              />
              {errors.punto_de_venta && (
                <p className="text-[10px] text-destructive">{errors.punto_de_venta.message}</p>
              )}
            </div>
          </div>

          {/* Entorno */}
          <div className="space-y-1.5">
            <Label className="text-xs">Entorno</Label>
            <Controller
              name="environment"
              control={control}
              render={({ field }) => (
                <div className="flex rounded-lg border border-input overflow-hidden">
                  {(["testing", "production"] as const).map((env) => (
                    <button
                      key={env}
                      type="button"
                      onClick={() => field.onChange(env)}
                      className={`flex-1 py-1.5 text-[11px] font-semibold transition-colors ${
                        field.value === env
                          ? env === "production"
                            ? "bg-green-600 text-white"
                            : "bg-gray-800 text-white"
                          : "bg-white text-gray-400 hover:bg-gray-50"
                      }`}
                    >
                      {env === "testing" ? "Homologación (testing)" : "Producción"}
                    </button>
                  ))}
                </div>
              )}
            />
          </div>

          {/* Certificado */}
          <PemUploader
            label="Certificado (.crt)"
            icon={FileText}
            value={certificate}
            onChange={(val) => setValue("certificate", val, { shouldValidate: true })}
            error={errors.certificate?.message}
          />

          {/* Clave privada */}
          <PemUploader
            label="Clave privada (.key)"
            icon={FileKey2}
            value={privateKey}
            onChange={(val) => setValue("private_key", val, { shouldValidate: true })}
            error={errors.private_key?.message}
            hidden
          />

          {serverError && (
            <p className="text-xs text-destructive bg-red-50 border border-red-100 rounded-md px-3 py-2">
              {serverError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={isSubmitting}>
              {isSubmitting ? "Guardando..." : "Guardar credenciales"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
```

- [ ] **Step 2: Commit**

```bash
git add src/components/afipIntegration/AfipConfigDialog.tsx
git commit -m "feat(afip): add AfipConfigDialog component"
```

---

## Task 6: Wiring en OrgNodeGraph

**Files:**
- Modify: `src/components/admin/organization/OrgNodeGraph.tsx`

- [ ] **Step 1: Agregar import y estado**

En `src/components/admin/organization/OrgNodeGraph.tsx`, agregar el import de `AfipConfigDialog`:

```tsx
import { AfipConfigDialog } from "@/components/afipIntegration/AfipConfigDialog";
```

Dentro de `OrgNodeGraph`, junto al estado `wizardTarget` existente (línea ~20), agregar:

```tsx
const [afipDialogOpen, setAfipDialogOpen] = useState(false);
```

- [ ] **Step 2: Reemplazar el handler vacío de onOpenAfip**

Localizar la línea (actualmente ~194):

```tsx
<OrgIntegrationsCard
  afipConfigured={!!org.afip_id}
  onOpenAfip={() => { }}
/>
```

Reemplazar por:

```tsx
<OrgIntegrationsCard
  afipConfigured={!!org.afip_id}
  onOpenAfip={() => setAfipDialogOpen(true)}
/>
```

- [ ] **Step 3: Agregar el dialog al render**

Junto al `MpWizardDialog` existente (línea ~228), agregar:

```tsx
<AfipConfigDialog
  open={afipDialogOpen}
  onOpenChange={setAfipDialogOpen}
  orgId={orgId}
/>
```

- [ ] **Step 4: Commit**

```bash
git add src/components/admin/organization/OrgNodeGraph.tsx
git commit -m "feat(afip): wire AfipConfigDialog into OrgNodeGraph"
```

---

## Task 7: Verificación manual

- [ ] **Step 1: Levantar dev server**

```bash
npm run dev
```

- [ ] **Step 2: Probar el flujo feliz**

1. Ir a la página de Organización
2. Verificar que la card AFIP muestra borde punteado (no configurado)
3. Hacer click en el "+" de AFIP → debe abrir el dialog
4. Completar el formulario con datos de prueba:
   - CUIT: `20123456789`
   - Condición: Resp. Inscripto
   - Punto de venta: `1`
   - Entorno: Homologación
   - Certificado: pegar cualquier texto que empiece con `-----BEGIN CERTIFICATE-----` y termine con `-----END CERTIFICATE-----`
   - Clave privada: pegar cualquier texto que empiece con `-----BEGIN PRIVATE KEY-----` y termine con `-----END PRIVATE KEY-----`
5. Click "Guardar" → el dialog se cierra
6. Verificar en Supabase Table Editor que existe una fila en `afip_credentials`
7. Verificar que `organizations.afip_id` se actualizó con el CUIT
8. Verificar que la card AFIP ahora muestra punto azul (configurado)

- [ ] **Step 3: Probar validaciones**

1. Enviar con CUIT de 10 dígitos → debe mostrar error
2. Enviar sin certificado → debe mostrar error de campo requerido
3. Enviar con texto de certificado inválido (sin headers PEM) → debe mostrar error de formato
4. Probar subir archivos `.crt` y `.key` con el botón "Subir archivo"

- [ ] **Step 4: Lint**

```bash
npm run lint
```

Corregir cualquier error de lint antes de continuar.

---

## Notas importantes

- La clave privada se oculta en el textarea por defecto (texto transparente). El ícono de ojo la muestra.
- La validación de PEM es básica (headers/footers). El formato real se valida cuando la Lambda intente usarlo.
- El RPC usa `current_setting('app.settings.jwt_secret', true)` como clave de encriptación — debe coincidir con la clave que usa el RPC `upsert_integration_credential` de MP. Verificar esto antes de correr la migración.
- Si `app.settings.jwt_secret` no está disponible como setting, reemplazar con el mecanismo de encriptación que ya usa el sistema (por ej. un secret de Supabase Vault).
