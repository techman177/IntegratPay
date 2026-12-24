import { Suspense } from "react";
import AuthShell from "@/app/components/auth-shell";
import ForgotPasswordForm from "@/app/components/forgot-password-form";

type ForgotPasswordPageProps = {
  searchParams: Promise<{ error?: string | string[] }>;
};

export default function ForgotPasswordPage({
  searchParams,
}: ForgotPasswordPageProps) {
  return (
    <Suspense fallback={<RecoveryLoading />}>
      <ForgotPasswordContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ForgotPasswordContent({
  searchParams,
}: ForgotPasswordPageProps) {
  const params = await searchParams;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;
  const initialError =
    error === "callback"
      ? "El enlace no se pudo validar o venció. Solicita uno nuevo."
      : null;

  return (
    <AuthShell
      title="Restablece tu contraseña"
      description="Te enviaremos un enlace seguro al correo asociado a tu cuenta."
    >
      <ForgotPasswordForm initialError={initialError} />
    </AuthShell>
  );
}

function RecoveryLoading() {
  return (
    <main className="auth-loading">
      <span className="auth-brand-mark"><i /><i /><i /></span>
      <span>Preparando recuperación segura...</span>
    </main>
  );
}
