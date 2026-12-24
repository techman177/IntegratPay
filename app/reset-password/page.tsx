import { Suspense } from "react";
import AuthShell from "@/app/components/auth-shell";
import ResetPasswordForm from "@/app/components/reset-password-form";

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<RecoveryLoading />}>
      <AuthShell
        title="Crea una nueva contraseña"
        description="Elige una contraseña segura para proteger tu cuenta."
      >
        <ResetPasswordForm />
      </AuthShell>
    </Suspense>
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
