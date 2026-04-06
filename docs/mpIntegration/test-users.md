# MercadoPago — Usuarios de Prueba

Usuarios creados para testear los flows de pago en entorno sandbox (token `TEST-`).

> La contraseña completa se ve en el panel de MP Developers:
> https://www.mercadopago.com.ar/developers/panel/app/867544607448642/test-users

---

## Comprador — QR Mostrador

| Campo | Valor |
|-------|-------|
| **User ID** | `3264696201` |
| **Nickname / Usuario** | `TESTUSER1072233465529652764` |
| **Contraseña** | ver panel MP Developers |
| **Saldo inicial** | $5.000 ARS |
| **Perfil** | buyer |
| **Site** | MLA (Argentina) |
| **Creado** | 2026-03-13 |
| **Descripción** | Comprador para probar QR Mostrador en PediClick |

### Cómo usar

1. En el celular, cerrar sesión en la app de Mercado Pago
2. Iniciar sesión con el usuario de prueba (nickname + contraseña del panel)
3. En PediClick armar una orden y clickear "Pagar MP" → "Iniciar pago"
4. Escanear el QR con esta cuenta de prueba
5. Confirmar el pago en la app

---

## Notas

- Estos usuarios solo funcionan con tokens `TEST-`. Con `APP_USR-` (producción) usar cuentas reales.
- Si el saldo se agota, se puede recargar desde el panel o con la herramienta `add_money_test_user` del MCP.
