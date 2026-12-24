"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const neutralSuccess =
  "Si el correo está registrado, te enviamos un enlace para restablecer tu contraseña. Revisa tu bandeja de entrada y spam.";

export default function ForgotPasswordForm({
  initialError,
}: {
  initialError: string | null;
}) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState(initialError ?? "");
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");

    const normalizedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Escribe un correo electrónico válido.");
      return;
    }

    setPending(true);
    try {
      const supabase = createClient();
      const redirectTo =
        `${window.location.origin}/auth/callback?next=/reset-password`;
      const { error: requestError } =
        await supabase.auth.resetPasswordForEmail(normalizedEmail, {
          redirectTo,
        });
      if (requestError && process.env.NODE_ENV === "development") {
        console.error("[auth] resetPasswordForEmail failed", {
          message: requestError.message,
          status: requestError.status,
          code: requestError.code,
        });
      }
      setMessage(neutralSuccess);
    } catch {
      setMessage(neutralSuccess);
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="login-form" onSubmit={handleSubmit} noValidate>
      <label htmlFor="recovery-email">Correo electrónico</label>
      <input
        id="recovery-email"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="nombre@empresa.com"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        aria-required="true"
        aria-describedby={error ? "recovery-error" : message ? "recovery-success" : undefined}
        disabled={pending}
      />
      {error && (
        <p className="login-error" id="recovery-error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="login-success" id="recovery-success" role="status">
          {message}
        </p>
      )}
      <button className="login-submit" type="submit" disabled={pending}>
        {pending ? "Enviando enlace..." : "Enviar enlace de recuperación"}
        {!pending && <span aria-hidden="true">→</span>}
      </button>
      <p className="auth-help auth-help-inline">
        <Link href="/login">Volver a iniciar sesión</Link>
      </p>
    </form>
  );
}
