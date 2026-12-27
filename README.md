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

El panel consulta agencias, perfiles y enlaces de pago desde Supabase con la sesión existente y sujeto a RLS. Los enlaces de pago externos abren la URL configurada por reserva o, si está vacía, la URL por defecto del servidor. IntegratPay no procesa la transacción ni implementa webhooks, carga de comprobantes o confirmación automática del proveedor.

## Opciones de pago

La pantalla pública admite WeTravel, HandyPay, Pagadito, Binance Pay y Western Union por WhatsApp. No se añaden otros proveedores. Los enlaces personalizados solo aceptan URLs `https://`; cuando no hay URL ni Binance Pay ID configurados, la opción aparece deshabilitada como «Próximamente». Las variables se leen solo en el servidor y no deben llevar el prefijo `NEXT_PUBLIC_`.

La vista pública presenta la política de cancelación en español, inglés o italiano y exige marcar su aceptación antes de habilitar las opciones de pago. El flujo público actual es de solo lectura y no dispone de una columna ni una operación autorizada para guardar la aceptación en Supabase; por eso no se registra allí un timestamp y no se modifican el esquema ni las políticas RLS.

Al crear un cobro, el teléfono del cliente se normaliza para WhatsApp; los números dominicanos locales con prefijo 809, 829 o 849 reciben el código de país `1`. El mensaje se puede preparar en español, inglés o italiano e incluir una nota breve de reserva. Después de guardar, se abre el `wa.me` del teléfono del cliente; la vista previa permite copiar el mensaje o el enlace, y reenviar el mismo cobro guardado sin crear otro. Si el teléfono no es válido o el navegador bloquea la ventana, el panel muestra un aviso y deja disponibles las acciones de copia/reenvío cuando corresponda.

El destinatario del mensaje al cliente siempre sale de `customer_phone`; `HANSEL_WHATSAPP` se reserva exclusivamente para coordinar pagos por Western Union. El logo público de la agencia acepta únicamente URLs HTTPS y usa el isotipo de IntegratPay si falta o no carga el logo.

Añade la configuración local al final de `.env.local` (sin borrar las variables existentes):

```dotenv
HANSEL_WHATSAPP=
WETRAVEL_DEFAULT_LINK=
HANDYPAY_DEFAULT_LINK=
PAGADITO_DEFAULT_LINK=
BINANCE_PAY_ID=
BINANCE_DEFAULT_LINK=
WESTERN_UNION_ENABLED=true
```

Configura `HANSEL_WHATSAPP` con el número de coordinación de Western Union en formato internacional, solo dígitos. No se usa para enviar mensajes al teléfono del cliente.

Antes de ejecutar la aplicación con el esquema nuevo, copia y ejecuta en Supabase SQL Editor, en este orden:

1. [`supabase/payment-provider-columns.sql`](./supabase/payment-provider-columns.sql): añade columnas de mercado y enlaces usando únicamente `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`.
2. [`supabase/get-public-payment-options.sql`](./supabase/get-public-payment-options.sql): crea una RPC pública limitada que devuelve únicamente mercado y URLs para un enlace pendiente vigente; no devuelve importes ni datos de comisión.

La acción de edición usa la sesión actual y las políticas RLS existentes; no las omite ni las modifica. Si RLS no permite actualizar `payment_links`, el panel informa el error y se debe configurar el permiso en Supabase por separado.

## Estructura

- `app/components/`: dashboard interactivo y vistas por rol.
- `app/actions/auth.ts`: acciones de inicio y cierre de sesión.
- `app/(private)/`: rutas que requieren sesión y rol de administrador matriz.
- `app/login/`: inicio de sesión.
- `lib/auth/matrix-admin.ts`: validación del perfil con RLS.
- `lib/supabase/`: clientes de navegador/servidor y configuración pública.
- `proxy.ts`: actualización de cookies de sesión SSR.
- `lib/demo-data.ts`: tipos y datos iniciales en memoria.
- `lib/payments/methods.ts`: configuración segura y orden de las opciones públicas de pago.
- `supabase/`: SQL para añadir columnas y exponer únicamente las opciones de pago públicas.
- `app/`: ruta de entrada, layout y estilos globales.

`lib/demo-data.ts` conserva tipos y datos de ejemplo para la interfaz. Los cobros y enlaces de esta ruta se consultan desde Supabase; las nuevas opciones abren enlaces externos y no sustituyen el procesamiento o la confirmación de pagos.

## Comprobaciones

```bash
npm run lint
npm run build
```
