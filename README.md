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
├── api/              # Funciones Vercel: sitemap.xml y robots.txt dinámicos
├── vercel.json       # Cabeceras de seguridad, CSP y rewrites
├── assets/           # CSS, JS, fuentes vendorizadas e imágenes
└── docs/guia-cliente # Guía de uso breve (HTML + PDF)
```

## Configuración

- Proyecto Supabase: `glqyfgbgsecxxyttsgdu` (la URL y la clave publishable viven en `assets/js/config.js`).
- Bucket de Storage: `product-images` (público).
- `mailer_autoconfirm: true` y proveedor `email` activo.
- **URL Configuration** (Authentication → URL Configuration), obligatorio para recuperar contraseña:
  - Site URL: `https://goskincarebeauty.vercel.app`
  - Redirect URLs: `https://goskincarebeauty.vercel.app/**` (y el dominio propio cuando exista; en local, `http://localhost:3000/**`).
  - La web envía siempre `redirectTo` con el dominio actual; si el dominio no está en Redirect URLs, Supabase usa el Site URL. Si el Site URL quedara en `http://localhost:3000`, el enlace del correo se queda cargando y no abre.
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

`crear_pedido` valida precios y disponibilidad en el servidor y aplica un límite anti-abuso: máximo 8 intentos de pedido cada 10 minutos por usuario/IP (tabla interna `intentos_pedido`, solo accesible desde la función).

## Seguridad

- En el repositorio solo vive la **clave publishable** de Supabase (diseñada para el frontend). La `service_role` y los tokens nunca se guardan en git; `.env.local` y `.vercel/` están ignorados.
- RLS activo en todas las tablas. `perfiles` solo permite editar `nombre` y `telefono`; `rol` y `estado` están bloqueados a nivel de columna.
- Las funciones administrativas (`resolver_solicitud_admin`, `admin_actualizar_usuario`) verifican `es_superadmin()` en el servidor.
- Cabeceras en `vercel.json`: CSP (`script-src 'self'`, sin scripts inline), HSTS, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` y `noindex` en admin/cuenta/carrito.
- Contraseñas de mínimo 8 caracteres.
- Pendiente recomendado: activar verificación de correo cuando haya SMTP propio y añadir captcha si llega spam de pedidos.

## SEO y Google

- `assets/js/seo.js` genera canonical, Open Graph, Twitter Card y datos estructurados (tienda, sitio, producto, migas) usando **el dominio desde el que se visita el sitio**: funciona igual en `goskincarebeauty.vercel.app`, en cualquier alias de Vercel o en un dominio propio.
- `/sitemap.xml` y `/robots.txt` son dinámicos (`api/sitemap.js`, `api/robots.js`): anuncian el dominio actual e incluyen todos los productos visibles con sus fotos.
- `producto.html?slug=...` actualiza título, descripción, canonical y JSON-LD `Product` (precio USD, disponibilidad). Si el producto no existe se marca `noindex`.
- Para aparecer en Google: abrir [Google Search Console](https://search.google.com/search-console), añadir la propiedad del dominio que se use (verificación por DNS o etiqueta HTML) y enviar `https://<dominio>/sitemap.xml`. Google indexa solo, pero la consola acelera y avisa errores.
- `admin.html`, `cuenta.html` y `carrito.html` llevan `noindex` y `Disallow` en robots.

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
