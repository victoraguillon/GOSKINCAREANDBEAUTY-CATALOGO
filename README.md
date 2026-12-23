# GO Skin Care & Beauty — Catálogo Online

Catálogo en español para GO Skin Care & Beauty: portada, catálogo, ficha de producto, carrito, pedidos por WhatsApp, cuentas de clienta y panel administrativo.

## Stack

- HTML / CSS / JavaScript vanilla (sin framework ni build)
- Supabase (Postgres + Auth + Storage) — plan gratuito
- Vercel — producción en `https://goskincarebeauty.vercel.app`

## Estructura

```
CATALOGO-GOSKINCAREANDBEAUTY/
├── index.html        # Portada
├── catalogo.html     # Catálogo con filtros
├── producto.html     # Ficha de producto (?slug=)
├── carrito.html      # Carrito y confirmación de pedido
├── cuenta.html       # Ingreso, registro, recuperación de contraseña y cuenta
├── admin.html        # Panel administrativo
├── terminos.html      # Términos y condiciones
├── privacidad.html    # Política de privacidad
├── 404.html          # Página no encontrada
├── robots.txt / sitemap.xml
├── vercel.json       # Cabeceras de seguridad
├── assets/           # CSS, JS, fuentes vendorizadas e imágenes
└── docs/guia-cliente # Guía de uso breve (HTML + PDF)
```

## Configuración

- Proyecto Supabase: `glqyfgbgsecxxyttsgdu` (la URL y la clave publishable viven en `assets/js/config.js`).
- Bucket de Storage: `product-images` (público).
- `mailer_autoconfirm: true` y proveedor `email` activo.
- Redirect URL de recuperación de contraseña: `https://goskincarebeauty.vercel.app/cuenta.html` (agregar en Authentication → URL Configuration).
- El catálogo se administra desde `/admin.html`. El superadmin actual es `goskincarebeautydev@gmail.com`.

## Panel administrativo

Secciones: Inicio, Productos, Categorías, Pedidos, Ajustes y Equipo (solo superadmin).
Roles: `superadmin`, `admin`, `cliente`, `invitado`.

Para promover un superadmin:

```sql
update public.perfiles set rol = 'superadmin', estado = 'aprobado' where email = 'tu@email.com';
```

## Pedidos

Los pedidos se guardan en Supabase con código `GO-000123` antes de abrir WhatsApp. El envío y el pago se coordinan por WhatsApp con el número configurado en Ajustes.

## Desplegar en Vercel

Requiere Vercel CLI y sesión iniciada:

```
vercel deploy --prod --yes --archive=tgz --scope team_ZCnJbOIBOZtKXbX88TaXuhIR
```

No hay auto-deploy desde GitHub; publicar con el comando anterior después de cada cambio.

## Correo de recuperación de contraseña

El envío usa el SMTP por defecto de Supabase, que es limitado y suele caer en spam. Para producción se recomienda configurar un SMTP propio (Resend, Brevo, etc.) en Authentication → SMTP Settings.

## Nota sobre el plan gratuito de Supabase

Los proyectos gratuitos se **pausan después de ~7 días sin actividad**. Entra al panel al menos una vez por semana o pasa a un plan pago. Conviene exportar un respaldo SQL periódicamente.

## Guía de uso

- `docs/guia-cliente/index.html`
- `docs/guia-cliente/Guia-de-uso-GO-Skin-Care-and-Beauty.pdf`

## Contacto

WhatsApp: `+58 412-1084502` (código `584121084502`). Instagram: `@skincarebeautygoma`.
