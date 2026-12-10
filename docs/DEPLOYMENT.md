# Desarrollo y despliegue

GitHub Actions valida los cambios de `main` y de los pull requests. Vercel está conectado a `main` para generar Production; los estados reales aparecen en las pestañas **Actions** y **Deployments** de GitHub y Vercel.

## Preparar un entorno

Crea un proyecto Supabase separado para Development o Preview. Configura las variables de `.env.example` en el ambiente correspondiente y usa las URL públicas y claves del proyecto aislado.

| Variable | Uso |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | URL pública del ambiente |
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase de ese ambiente |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clave publicable de Supabase |
| `NEXT_PUBLIC_HCAPTCHA_SITE_KEY` | Site key pública de hCaptcha |
| `SUPABASE_SERVICE_ROLE_KEY` | Operaciones privilegiadas solo desde servidor |
| `PARADISE_IDENTITY_DEMO_ENABLED` | Habilita la demo ficticia solo en loopback |
| `PARADISE_IDENTITY_REAL_ENABLED` | Control del flujo de verificación real en Production |
| `CRON_SECRET` | Autentica la tarea de retención programada |

No compartas ni registres valores secretos. Configura el secreto hCaptcha en Supabase Auth, no en variables públicas de Next.js. Configura las URL de redirección y correo de Auth para cada ambiente.

Para que la confirmación y la recuperación lleguen a direcciones ajenas al equipo del proyecto, configura **Custom SMTP** en Supabase → Authentication → SMTP Settings con un proveedor de correo, su remitente verificado y sus credenciales. El servidor de correo incorporado de Supabase solo admite direcciones autorizadas del equipo y tiene un límite de dos mensajes por hora. Activa **Confirm email**, revisa la URL del sitio y permite el callback `/auth/callback` del dominio publicado en las URL de redirección. La aplicación permite reenviar la confirmación desde `/reenviar-confirmacion`; un evento `mail.send` en Auth confirma la solicitud de envío, no la entrega al buzón.

## Desarrollo local

Usa una pila Supabase local o un proyecto aislado de Development. Nunca conectes pruebas de escritura a Production o Preview con datos reales.

```bash
pnpm install --frozen-lockfile
cp .env.example .env.local
pnpm dev
```

Completa `.env.local` con los valores del ambiente aislado. Para comandos de Supabase, consulta `supabase --help` y [base de datos](DATABASE.md). La demo de identidad solo acepta el fixture ficticio permitido en loopback.

## Publicar en Production

1. Ejecuta las comprobaciones pertinentes y revisa el diff.
2. Asegúrate de que el push a `main` sea fast-forward; no uses force push.
3. Revisa GitHub Actions y el despliegue que Vercel asoció al SHA.
4. Comprueba las rutas y los flujos relevantes cuando el deployment quede disponible.

Las migraciones de PostgreSQL se aplican de forma incremental y controlada. GitHub Actions reconstruye su propia base efímera para probar el conjunto; ese reset no se ejecuta en ambientes persistentes.

## Separación de ambientes

- **Development**: proyecto Supabase aislado o pila loopback, con datos ficticios
- **Preview**: proyecto Supabase de prueba independiente si necesita rutas autenticadas
- **Production**: variables, Auth, Storage y base exclusivos del ambiente real

No conectes Preview a Production para habilitar una vista dinámica. No asumas que el estado `READY` de Vercel confirma Auth, correo, CAPTCHA, Storage o una sesión autenticada; valida cada integración por separado.

## Diagnóstico de lentitud

Revisa los errores y tiempos de las funciones en Vercel junto con el estado y los registros de Data API, Auth y Storage en Supabase. Una función lenta puede estar esperando una consulta o la firma de imágenes; el estado del despliegue por sí solo no identifica ese origen. La renovación de sesión debe ejecutarse en rutas de aplicación, no al solicitar fuentes o imágenes públicas.

`vercel.json` ubica las funciones en `sfo1` porque el proyecto Supabase de Production responde desde `us-west-2`. Si cambia la región de la base, revisa esta configuración para conservar la cercanía entre aplicación y datos.
