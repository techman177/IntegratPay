"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type RecoveryStatus = "checking" | "ready" | "missing" | "updated";

export default function ResetPasswordForm() {
  const router = useRouter();
  const [status, setStatus] = useState<RecoveryStatus>("checking");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.resolve()
      .then(() => createClient().auth.getUser())
      .then(({ data, error: sessionError }) => {
        if (active) setStatus(!sessionError && data.user ? "ready" : "missing");
      })
      .catch(() => {
        if (active) setStatus("missing");
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (status !== "updated") return;
    const timeout = window.setTimeout(() => {
      router.replace("/login?password=updated");
    }, 1800);
    return () => window.clearTimeout(timeout);
  }, [router, status]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.");
      return;
    }
    if (password !== confirmation) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setPending(true);
    try {
      const supabase = createClient();
      const { data: sessionData, error: sessionError } =
        await supabase.auth.getUser();
      if (sessionError || !sessionData.user) {
        setStatus("missing");
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });
      if (updateError) {
        setError(
          "El enlace venció o ya no es válido. Solicita uno nuevo para continuar.",
        );
        setStatus("missing");
        return;
      }

      setStatus("updated");
    } catch {
      setError(
        "No se pudo actualizar la contraseña. Solicita un enlace nuevo e inténtalo otra vez.",
      );
    } finally {
      setPending(false);
    }
  }

  if (status === "checking") {
    return <p className="auth-description auth-status">Validando el enlace seguro...</p>;
  }

  if (status === "missing") {
    return (
      <div className="recovery-message">
        <p className="login-error" role="alert">
          {error || "No hay una sesión de recuperación válida o el enlace venció."}
        </p>
        <Link className="login-submit recovery-link-button" href="/forgot-password">
          Volver a solicitar el enlace
        </Link>
      </div>
    );
  }

  if (status === "updated") {
    return (
      <p className="login-success" role="status">
        Tu contraseña se actualizó correctamente. Te llevaremos al inicio de sesión.
      </p>
    );
  }

  return (
    <form className="login-form" onSubmit={handleSubmit} noValidate>
      <label htmlFor="new-password">Nueva contraseña</label>
      <input
        id="new-password"
        name="password"
        type="password"
        autoComplete="new-password"
        placeholder="Al menos 8 caracteres"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        aria-required="true"
        disabled={pending}
      />
      <label htmlFor="confirm-password">Confirmar nueva contraseña</label>
      <input
        id="confirm-password"
        name="confirmation"
        type="password"
        autoComplete="new-password"
        placeholder="Escribe de nuevo tu contraseña"
        value={confirmation}
        onChange={(event) => setConfirmation(event.target.value)}
        aria-required="true"
        disabled={pending}
      />
      {error && (
        <p className="login-error" role="alert">
          {error}
        </p>
      )}
      <button className="login-submit" type="submit" disabled={pending}>
        {pending ? "Actualizando..." : "Guardar nueva contraseña"}
        {!pending && <span aria-hidden="true">→</span>}
      </button>
    </form>
  );
}
