# Integración AFIP — PediClick

> Objetivo: permitir que cada organización (tenant) emita comprobantes electrónicos (Facturas A, B y C) a través de los Web Services de AFIP, directamente desde PediClick.
>
> Nota: si la complejidad de la integración directa escala (múltiples tipos de IVA, contingencia, Bienes Personales, etc.), se puede migrar a un servicio intermediario como TusFacturas o Facturante sin cambiar la interfaz del frontend.

---

## 1. Cómo funciona AFIP (arquitectura de sus Web Services)

AFIP expone dos Web Services SOAP que se usan en cadena:

### 1.1 WSAA — Autenticación
- El cliente manda un XML firmado con su certificado + clave privada
- AFIP devuelve un **Ticket de Acceso (TA)** — contiene `token` + `sign`
- El TA es válido por **12 horas** — se cachea en la Lambda y se renueva automáticamente
- `node-afip` maneja esto de forma transparente

### 1.2 WSFE — Facturación Electrónica
- Con el TA, se llama a `FECAESolicitar` con los datos del comprobante
- AFIP valida y devuelve el **CAE** (Código de Autorización Electrónico)
- El CAE va impreso en la factura junto con la fecha de vencimiento del CAE

### Entornos
| Entorno | Uso |
|---|---|
| Homologación (testing) | Pruebas — no genera comprobantes reales |
| Producción | Comprobantes fiscalmente válidos |

---

## 2. Credenciales necesarias por organización

Cada tenant de PediClick debe cargar sus propias credenciales AFIP:

| Campo | Tipo | Descripción |
|---|---|---|
| `cuit` | string (11 dígitos) | CUIT del titular de la organización |
| `certificate` | text (PEM) | Certificado `.crt` emitido por AFIP |
| `private_key` | text (PEM) | Clave privada `.key` correspondiente al certificado |
| `punto_de_venta` | integer | Número de punto de venta autorizado en AFIP |
| `condicion_fiscal` | enum | `RESPONSABLE_INSCRIPTO` o `MONOTRIBUTISTA` |
| `environment` | enum | `testing` o `production` |

### Cómo el cliente obtiene el certificado (trámite AFIP)

El certificado es tramitado **por el cliente** en el portal de AFIP. PediClick no puede hacerlo por ellos porque requiere Clave Fiscal.

**Pasos:**
1. Entrar a [clavefiscal.afip.gob.ar](https://clavefiscal.afip.gob.ar) con CUIT + Clave Fiscal
2. Ir a **Administrador de Relaciones de Clave Fiscal** → **Servicios Interactivos** → **Administración de Certificados Digitales**
3. Crear un nuevo certificado para el servicio `wsfe` (Web Service de Facturación Electrónica)
4. AFIP genera el par clave privada + certificado (o se puede subir un CSR generado externamente con `openssl`)
5. Descargar el `.crt` y el `.key`
6. Pegar ambos en el wizard de configuración AFIP de PediClick

**Vigencia del certificado:** 2 años — hay que renovarlo antes de que venza.

---

## 3. Tipos de comprobantes

La condición fiscal del emisor determina qué tipos de comprobante puede emitir:

| Emisor | Receptor | Comprobante | Código AFIP |
|---|---|---|---|
| Responsable Inscripto | Responsable Inscripto (con CUIT) | Factura A | 1 |
| Responsable Inscripto | Consumidor Final / Monotributista | Factura B | 6 |
| Monotributista | Cualquiera | Factura C | 11 |

También existen Notas de Crédito (A=3, B=8, C=13) y Notas de Débito (A=2, B=7, C=12) — para devoluciones/ajustes.

### Lógica de selección automática al facturar

```
si emisor == RESPONSABLE_INSCRIPTO:
  si receptor tiene CUIT y es RI → Factura A
  sino → Factura B
si emisor == MONOTRIBUTISTA:
  → Factura C (siempre)
```

---

## 4. Datos necesarios para crear un comprobante (WSFE)

### Campos del comprobante
| Campo AFIP | Descripción | Ejemplo |
|---|---|---|
| `PtoVta` | Punto de venta | `1` |
| `CbteTipo` | Tipo de comprobante | `6` (Factura B) |
| `Concepto` | 1=Productos, 2=Servicios, 3=Ambos | `1` |
| `DocTipo` | Tipo doc receptor: 80=CUIT, 96=DNI, 99=CF | `99` |
| `DocNro` | Nro doc receptor (0 si consumidor final) | `0` |
| `CbteDesde/Hasta` | Número de factura (last + 1) | `42` |
| `CbteFch` | Fecha YYYYMMDD | `20260401` |
| `ImpTotal` | Total con IVA | `1210.00` |
| `ImpNeto` | Base imponible | `1000.00` |
| `ImpIVA` | Monto IVA | `210.00` |
| `ImpTotConc` | No gravado | `0` |
| `ImpOpEx` | Exento | `0` |
| `MonId` | Moneda | `PES` |
| `MonCotiz` | Cotización (1 para pesos) | `1` |
| `Iva` | Array de alícuotas | `[{Id: 5, BaseImp: 1000, Importe: 210}]` |

### Alícuotas de IVA
| Código | Alícuota |
|---|---|
| `3` | 0% |
| `4` | 10.5% |
| `5` | 21% |
| `6` | 27% |
| `8` | 5% |
| `9` | 2.5% |

---

## 5. Arquitectura de la integración

```
┌─────────────────────────────────────────┐
│             PediClick Frontend           │
│                                         │
│  ┌──────────────────────────────────┐   │
│  │ Wizard configuración AFIP        │   │
│  │ (un solo paso — dialog)          │   │
│  │ • CUIT                           │   │
│  │ • Certificado (PEM paste/upload) │   │
│  │ • Clave privada (PEM)            │   │
│  │ • Punto de venta                 │   │
│  │ • Condición fiscal               │   │
│  │ • Entorno (testing/producción)   │   │
│  └────────────────┬─────────────────┘   │
│                   │ guarda en Supabase  │
└───────────────────┼─────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────┐
│              Supabase                   │
│  tabla: afip_credentials                │
│  • cifrado en reposo (Supabase Vault    │
│    o columnas encrypted)                │
│  • RLS: solo la propia org puede leer   │
│                                         │
│  tabla: organizations                   │
│  • afip_id = CUIT (cuando configurado)  │
└───────────────────┬─────────────────────┘
                    │ credentials fetch
                    ▼
┌─────────────────────────────────────────┐
│        Lambda — Node.js + node-afip     │
│                                         │
│  1. Lee credentials de Supabase         │
│  2. WSAA → obtiene TA (cachea 12h)      │
│  3. WSFE → FECAESolicitar               │
│  4. Devuelve CAE + fecha vencimiento    │
│  5. Guarda CAE en la orden (Supabase)   │
└─────────────────────────────────────────┘
```

---

## 6. Schema de base de datos propuesto

```sql
-- Credenciales AFIP por organización
create table afip_credentials (
  id                uuid primary key default gen_random_uuid(),
  organization_id   uuid not null references organizations(organization_id),
  cuit              text not null,
  certificate       text not null,        -- PEM, cifrado
  private_key       text not null,        -- PEM, cifrado
  punto_de_venta    integer not null,
  condicion_fiscal  text not null check (condicion_fiscal in ('RESPONSABLE_INSCRIPTO', 'MONOTRIBUTISTA')),
  environment       text not null default 'testing' check (environment in ('testing', 'production')),
  created_at        timestamptz default now(),
  updated_at        timestamptz default now(),
  unique (organization_id)  -- una config por org por ahora
);

-- RLS: solo la propia organización puede leer sus credenciales
alter table afip_credentials enable row level security;

-- Columna en organizations (ya existe)
-- afip_id text null  → se llena con el CUIT al configurar
```

---

## 7. Frontend — Wizard de configuración

**Trigger:** click en "+" de AFIP en `OrgIntegrationsCard` → abre `AfipConfigDialog`

**Patrón:** igual a `MpWizardDialog` — un `Dialog` de shadcn/ui

**Campos en un solo formulario:**
- CUIT (input, validación: 11 dígitos numéricos)
- Condición fiscal (select: Responsable Inscripto / Monotributista)
- Punto de venta (input numérico)
- Entorno (toggle: Testing / Producción)
- Certificado (textarea PEM + botón "subir .crt")
- Clave privada (textarea PEM + botón "subir .key", tipo password/oculto)

**Al guardar:**
1. POST a servicio Supabase → inserta en `afip_credentials`
2. UPDATE `organizations.afip_id = cuit`
3. Invalida query `superadmin-org-tree` → card muestra estado configurado

---

## 8. Pendientes / Decisiones abiertas

- [ ] Confirmar si se usa Supabase Vault para cifrar `certificate` y `private_key`, o cifrado a nivel aplicación en la Lambda
- [ ] Definir qué datos del receptor captura PediClick en cada orden (CUIT/DNI del comprador) para determinar tipo de factura
- [ ] Implementar Lambda (Node.js + `node-afip`) — deploy en AWS Lambda o similar
- [ ] Flujo de renovación de certificado (aviso cuando está por vencer)
- [ ] Notas de Crédito para devoluciones (cancelación de órdenes)
- [ ] Manejo de contingencia AFIP (cuando AFIP está caído — facturas en modo offline con posterior envío)
