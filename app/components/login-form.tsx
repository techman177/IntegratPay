"use client";

import Link from "next/link";
import { useActionState } from "react";
import { authenticate, type LoginState } from "@/app/actions/auth";

const initialState: LoginState = { error: null };

export default function LoginForm({
  initialError,
}: {
  initialError: string | null;
}) {
  const [state, formAction, pending] = useActionState(
    authenticate,
    initialState,
  );
  const error = state.error ?? initialError;

  return (
    <form className="login-form" action={formAction} noValidate>
      <label htmlFor="email">Correo electrónico</label>
      <input
        id="email"
        name="email"
        type="email"
        autoComplete="username"
        placeholder="nombre@empresa.com"
        aria-required="true"
        aria-describedby={error ? "login-error" : undefined}
        disabled={pending}
      />

      <div className="password-label">
        <label htmlFor="password">Contraseña</label>
        <Link href="/forgot-password">¿Olvidaste tu contraseña?</Link>
      </div>
      <input
        id="password"
        name="password"
        type="password"
        autoComplete="current-password"
        placeholder="Escribe tu contraseña"
        aria-required="true"
        aria-describedby={error ? "login-error" : undefined}
        disabled={pending}
      />

      {error && (
        <p className="login-error" id="login-error" role="alert">
          {error}
        </p>
      )}

      <button className="login-submit" type="submit" disabled={pending}>
        {pending ? "Verificando acceso..." : "Iniciar sesión"}
        {!pending && <span aria-hidden="true">→</span>}
      </button>
      <p className="login-footnote">
        Acceso protegido para el equipo IntegratCore.
      </p>
    </form>
  );
}
