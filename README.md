# IntegratPay

Panel de prueba para que IntegratCore y sus agencias gestionen links de cobro, reservas y equipo. La interfaz está en español y permite alternar entre tres vistas con el selector «Vista de prueba».

## Ejecutar localmente

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

## Vistas incluidas

- **Administrador Matriz:** agencias, estado, métodos de pago y comisión de plataforma.
- **Dueño de Agencia:** perfil y marca de su agencia, equipo, cobros y reservas.
- **Empleado de Agencia:** generación de links de prueba y mensajes para WhatsApp.

Todos los datos y cambios viven en memoria y se restablecen al recargar. Los links y estados son demostrativos; no se conectan a un proveedor de pagos ni se procesan transacciones reales.

## Estructura

- `app/components/`: dashboard interactivo y vistas por rol.
- `lib/demo-data.ts`: tipos y datos iniciales en memoria.
- `app/`: ruta de entrada, layout y estilos globales.

La separación entre datos de demostración y la interfaz permite sustituir `lib/demo-data.ts` por servicios de Supabase y conectar Tilopay en una fase posterior.

## Comprobaciones

```bash
npm run lint
npm run build
```
