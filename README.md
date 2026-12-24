# IntegratPay

Panel de IntegratCore para gestionar agencias, links de cobro, reservas y equipo. La interfaz está en español.

## Ejecutar localmente

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

## Vistas incluidas

- **Administrador Matriz:** agencias, estado, métodos de pago y comisión de plataforma. El selector de roles de demostración solo aparece en desarrollo.
- **Dueño de Agencia:** perfil y marca de su agencia, equipo, cobros y reservas.
- **Empleado de Agencia:** generación de links de prueba y mensajes para WhatsApp.

## Autenticación

- Inicia sesión en `/login` con una cuenta de Supabase Auth.
- Solo se permite el acceso al panel cuando `auth.getUser()` valida la sesión y una consulta RLS a `public.profiles` confirma `id = auth.users.id`, `role = 'matrix_admin'` y `active = true`.
- `proxy.ts` actualiza la sesión SSR y sus cookies. El cierre de sesión invalida la sesión de Supabase.
- Configura `NEXT_PUBLIC_SUPABASE_URL` con la URL API del proyecto (`https://<proyecto>.supabase.co`), no la URL del Dashboard, y `NEXT_PUBLIC_SUPABASE_ANON_KEY` con la clave pública sin espacios ni comillas. La clave `SUPABASE_SERVICE_ROLE_KEY` no se utiliza desde el cliente ni es necesaria para este flujo.

Los datos del dashboard, agencias, reservas y links siguen siendo de demostración en memoria y se restablecen al recargar. No se conecta a un proveedor de pagos ni se procesan transacciones reales.

## Estructura

- `app/components/`: dashboard interactivo y vistas por rol.
- `app/actions/auth.ts`: acciones de inicio y cierre de sesión.
- `app/(private)/`: rutas que requieren sesión y rol de administrador matriz.
- `app/login/`: inicio de sesión.
- `lib/auth/matrix-admin.ts`: validación del perfil con RLS.
- `lib/supabase/`: clientes de navegador/servidor y configuración pública.
- `proxy.ts`: actualización de cookies de sesión SSR.
- `lib/demo-data.ts`: tipos y datos iniciales en memoria.
- `app/`: ruta de entrada, layout y estilos globales.

La separación entre datos de demostración y la interfaz permite sustituir `lib/demo-data.ts` por servicios de Supabase y conectar Tilopay en una fase posterior.

## Comprobaciones

```bash
npm run lint
npm run build
```
