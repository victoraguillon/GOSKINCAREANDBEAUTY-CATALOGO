# GO Skin Care & Beauty — Catálogo Online

Catálogo en español para GO Skin Care & Beauty: productos, carrito, pedidos por WhatsApp y panel administrativo completo.

## Stack

- HTML / CSS / Vanilla JavaScript (sin framework ni build)
- Supabase (Postgres + Auth + Storage) — plan gratuito
- Netlify — host gratuito propuesto: `goskincarebeauty.netlify.app`

## Estructura

```
CATALOGO-GOSKINCAREANDBEAUTY/
├── index.html        # Portada
├── catalogo.html     # Catálogo con filtros
├── producto.html     # Ficha de producto (?slug=)
├── carrito.html      # Carrito y resumen de pedido
├── cuenta.html       # Login / registro / cuenta
├── admin.html        # Panel administrativo
├── assets/           # CSS, JS, imágenes
├── docs/mockups/     # Galería de capturas de pantalla
└── ...
```

## Configuración inicial en Supabase

1. Crear proyecto en Supabase (plan gratuito).
2. Aplicar migraciones SQL desde `supabase/migrations/` en el dashboard de SQL.
3. Crear bucket `product-images` público.
4. Copiar la URL del proyecto y la clave publishable en `assets/js/config.js`.

## Confirmación de email

⚠️ **Importante**: la confirmación por email debe estar DESACTIVADA para que el registro funcione sin verificar correo.

Dashboard de Supabase → Authentication → Sign In / Providers → Email → **Confirm email: OFF**

Sin este cambio los usuarios se registran pero no pueden iniciar sesión hasta confirmar el correo.

## Promover superadmin

Después de crear tu cuenta con el email que quieras usar como superadmin, ejecutar en SQL:

```sql
update public.perfiles set rol = 'superadmin', estado = 'aprobado' where email = 'tu@email.com';
```

## Desplegar en Netlify

1. Crear cuenta Netlify y conectar este repositorio (o arrastrar la carpeta a Netlify Drop).
2. Netlify detectará `netlify.toml` (publish `.` sin build).
3. El subdominio gratuito será `goskincarebeauty.netlify.app`.

## Nota sobre el plan gratuito de Supabase

Los proyectos gratuitos de Supabase se **pausan después de ~7 días sin actividad**. Entra al dashboard al menos una vez a la semana para mantenerlo activo.

## Reemplazar datos de demostración

Los productos actuales son placeholders (`assets/img/demo/*.jpg`). Cárgalos desde el panel administrativo (`/admin.html`) con fotos reales en WebP comprimidas por el navegador.

## Contacto WhatsApp

Pedidos: `+58 412-1084502` (código `584121084502`). Envío y pago se coordinan por WhatsApp.

## Soporte

Cualquier duda, abre un issue en este repositorio.