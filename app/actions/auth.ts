"use server";

import { redirect } from "next/navigation";
import {
  classifySupabaseFailure,
  logAuthDiagnostic,
} from "@/lib/auth/diagnostics";
import { checkAuthenticatedProfile } from "@/lib/auth/matrix-admin";
import {
  SupabaseConfigurationError,
} from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { error: string | null };

function supabaseFailureMessage(error: unknown): string {
  const diagnostic = logAuthDiagnostic("supabase-auth-operation-failed", error);

  if (error instanceof SupabaseConfigurationError) {
    if (error.code === "SUPABASE_URL_INVALID") {
      return "La URL de Supabase no es válida. Usa la URL API del proyecto, con formato https://<proyecto>.supabase.co, no la dirección del Dashboard.";
    }

    if (error.code === "SUPABASE_PUBLIC_KEY_INVALID") {
      return "La clave pública de Supabase contiene espacios o comillas. Corrige NEXT_PUBLIC_SUPABASE_ANON_KEY en .env.local.";
    }

    return "Falta la URL o la clave pública de Supabase. Revisa NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY.";
  }

  switch (classifySupabaseFailure(error)) {
    case "configuration":
      return "Supabase rechazó la URL o la clave pública. Revisa la URL API del proyecto y su clave anon/publicable en .env.local.";
    case "credentials":
      return "El correo o la contraseña no son correctos.";
    case "email-unconfirmed":
      return "Confirma el correo de tu cuenta de Supabase antes de iniciar sesión.";
    case "network":
      return "No se pudo conectar con Supabase Auth. Revisa la conexión a internet y el estado del proyecto.";
    case "unavailable":
      return "El servicio de autenticación de Supabase no está disponible temporalmente.";
    case "rate-limit":
      return "Se alcanzó el límite de intentos. Espera unos minutos y vuelve a intentarlo.";
    case "other":
      return `Supabase no pudo completar la solicitud de acceso${diagnostic.code ? ` (código ${diagnostic.code})` : ""}. Revisa la configuración de Auth.`;
  }
}

async function clearFailedLoginSession(
  supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<string | null> {
  try {
    const { error } = await supabase.auth.signOut();
    if (!error || error.name === "AuthSessionMissingError") {
      return null;
    }
    logAuthDiagnostic("failed-login-session-cleanup-failed", error);
  } catch (error) {
    logAuthDiagnostic("failed-login-session-cleanup-threw", error);
  }

  return " No se pudo cerrar la sesión automáticamente; vuelve a intentarlo.";
}

export async function authenticate(
  _previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const emailValue = formData.get("email");
  const passwordValue = formData.get("password");
  const email = typeof emailValue === "string" ? emailValue.trim() : "";
  const password = typeof passwordValue === "string" ? passwordValue : "";

  if (!email || !password) {
    return { error: "Escribe tu correo y contraseña para continuar." };
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Escribe un correo electrónico válido." };
  }

  let supabase: Awaited<ReturnType<typeof createClient>>;
  try {
    supabase = await createClient();
  } catch (error) {
    if (!(error instanceof SupabaseConfigurationError)) {
      throw error;
    }
    return { error: supabaseFailureMessage(error) };
  }

  let signInResult;
  try {
    signInResult = await supabase.auth.signInWithPassword({ email, password });
  } catch (error) {
    return { error: supabaseFailureMessage(error) };
  }

  if (signInResult.error) {
    return { error: supabaseFailureMessage(signInResult.error) };
  }

  let userResult;
  try {
    userResult = await supabase.auth.getUser();
  } catch (error) {
    const message = supabaseFailureMessage(error);
    const cleanupMessage = await clearFailedLoginSession(supabase);
    return { error: `${message}${cleanupMessage ?? ""}` };
  }

  if (userResult.error) {
    const message = supabaseFailureMessage(userResult.error);
    const cleanupMessage = await clearFailedLoginSession(supabase);
    return { error: `${message}${cleanupMessage ?? ""}` };
  }

  if (!userResult.data.user) {
    const cleanupMessage = await clearFailedLoginSession(supabase);
    return {
      error: `No se pudo validar tu sesión. Inicia sesión nuevamente.${cleanupMessage ?? ""}`,
    };
  }

  const profileCheck = await checkAuthenticatedProfile(
    supabase,
    userResult.data.user.id,
  );

  if (profileCheck.status !== "authorized") {
    const cleanupMessage = await clearFailedLoginSession(supabase);
    let message: string;

    if (profileCheck.status === "profile-unavailable") {
      message =
        "No se encontró un perfil visible en public.profiles. Verifica que exista una fila con tu id, active = true y que RLS permita leerla.";
    } else if (profileCheck.status === "forbidden") {
      message =
        "Tu perfil no tiene un rol de acceso activo (matrix_admin, agency_owner o agency_employee). Pide al administrador revisar public.profiles.";
    } else if (profileCheck.reason === "rls") {
      message =
        "RLS bloqueó la lectura de tu perfil. Revisa la política SELECT de public.profiles para auth.uid() = id y active = true.";
    } else if (profileCheck.reason === "schema") {
      message = `No coincide el esquema de public.profiles${profileCheck.code ? ` (código ${profileCheck.code})` : ""}. Verifica la tabla y sus columnas.`;
    } else if (profileCheck.reason === "network") {
      message = "No se pudo conectar con la base de datos de Supabase para validar tu perfil.";
    } else {
      message = `Falló la consulta de public.profiles${profileCheck.code ? ` (código ${profileCheck.code})` : ""}. Revisa Supabase y sus políticas RLS.`;
    }

    return { error: `${message}${cleanupMessage ?? ""}` };
  }

  redirect("/");
}

export async function logout(): Promise<{ error: string } | never> {
  "use server";

  let supabase: Awaited<ReturnType<typeof createClient>>;
  try {
    supabase = await createClient();
  } catch (error) {
    if (!(error instanceof SupabaseConfigurationError)) {
      throw error;
    }
    return { error: supabaseFailureMessage(error) };
  }

  let signOutError: unknown;

  try {
    const result = await supabase.auth.signOut();
    signOutError = result.error;
  } catch (error) {
    return { error: supabaseFailureMessage(error) };
  }

  if (signOutError) {
    if (!(signOutError instanceof Error) || signOutError.name !== "AuthSessionMissingError") {
      return { error: supabaseFailureMessage(signOutError) };
    }
  }

  redirect("/login");
}
