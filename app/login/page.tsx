import { Suspense } from "react";
import { io } from "next/cache";
import AuthShell from "@/app/components/auth-shell";
import LoginForm from "@/app/components/login-form";

type LoginPageProps = {
  searchParams: Promise<{
    error?: string | string[];
    password?: string | string[];
  }>;
};

const accessMessages: Record<string, string> = {
  profile:
    "No se encontró un perfil visible en public.profiles. Verifica que exista una fila con tu id, active = true y que RLS permita leerla.",
  role: "Tu cuenta no tiene permiso de administrador matriz o está inactiva. Contacta al administrador de IntegratCore.",
  config:
    "La configuración de Supabase no es válida. NEXT_PUBLIC_SUPABASE_URL debe ser la URL API https://<proyecto>.supabase.co, no la dirección del Dashboard; revisa también la clave pública.",
  network:
    "No se pudo conectar con Supabase. Revisa tu conexión a internet y vuelve a intentarlo.",
  unavailable:
    "El servicio de Supabase no está disponible temporalmente. Revisa el estado del proyecto e inténtalo más tarde.",
  rls:
    "RLS bloqueó la lectura del perfil. Revisa la política SELECT de public.profiles para auth.uid() = id y active = true.",
  schema:
    "No coincide el esquema de public.profiles. Verifica que la tabla y las columnas role, active, full_name y email existan.",
  "profile-query":
    "Falló la consulta de public.profiles. Revisa la tabla, la conexión con Supabase y sus políticas RLS.",
  session: "No se pudo validar tu sesión. Inicia sesión nuevamente.",
};

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <Suspense fallback={<LoginLoading />}>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginContent({ searchParams }: LoginPageProps) {
  await io();
  const params = await searchParams;
  const errorKey = Array.isArray(params.error) ? params.error[0] : params.error;
  const initialError =
    errorKey && Object.hasOwn(accessMessages, errorKey)
      ? accessMessages[errorKey]
      : null;
  const passwordUpdated =
    (Array.isArray(params.password) ? params.password[0] : params.password) ===
    "updated";

  const supportEmail =
    process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "contact@integratcore.com";
  const supportSubject = encodeURIComponent("Soporte de acceso - IntegratPay");

  return (
    <AuthShell
      title="Bienvenido de vuelta"
      description="Inicia sesión con tus credenciales de IntegratCore."
      help={
        <p className="auth-help">
          ¿Necesitas ayuda para ingresar?{" "}
          <a href={`mailto:${supportEmail}?subject=${supportSubject}`}>
            Contacta a soporte
          </a>
        </p>
      }
    >
      {passwordUpdated && (
        <p className="login-success" role="status">
          Tu contraseña se actualizó correctamente. Inicia sesión con tu nueva contraseña.
        </p>
      )}
      <LoginForm initialError={initialError} />
    </AuthShell>
  );
}

function LoginLoading() {
  return (
    <main className="auth-loading">
      <span className="auth-brand-mark"><i /><i /><i /></span>
      <span>Preparando acceso seguro...</span>
    </main>
  );
}
