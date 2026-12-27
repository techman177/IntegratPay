"use server";

import { getMatrixAdminAccess } from "@/lib/auth/matrix-admin";
import { createClient } from "@/lib/supabase/server";

export type TeamRole =
  | "matrix_admin"
  | "agency_owner"
  | "agency_employee";

export type UpdateTeamMemberInput = {
  id: string;
  role: TeamRole;
  agency_id: string | null;
  active: boolean;
};

export type UpdateTeamMemberResult =
  | { ok: true; data: UpdateTeamMemberInput }
  | { ok: false; error: string };

export type InviteTeamMemberInput = {
  email: string;
  role: TeamRole;
  agency_id: string | null;
};

function failureMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "No se pudo completar la solicitud.";
}

export async function updateTeamMemberAction(
  input: UpdateTeamMemberInput,
): Promise<UpdateTeamMemberResult> {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Los datos del miembro no son válidos." };
  }

  const id = typeof input.id === "string" ? input.id.trim() : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return { ok: false, error: "El identificador del perfil no es válido." };
  }

  const validRoles: TeamRole[] = [
    "matrix_admin",
    "agency_owner",
    "agency_employee",
  ];
  if (!validRoles.includes(input.role)) {
    return { ok: false, error: "Selecciona un rol permitido." };
  }
  if (typeof input.active !== "boolean") {
    return { ok: false, error: "El estado del perfil no es válido." };
  }
  const agencyId =
    typeof input.agency_id === "string" ? input.agency_id.trim() : null;
  if (
    agencyId !== null &&
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      agencyId,
    )
  ) {
    return { ok: false, error: "La agencia seleccionada no es válida." };
  }
  if (
    (input.role === "matrix_admin" && agencyId !== null) ||
    (input.role !== "matrix_admin" && agencyId === null)
  ) {
    return {
      ok: false,
      error: "El rol debe tener una asignación de agencia coherente.",
    };
  }

  let access;
  try {
    access = await getMatrixAdminAccess();
  } catch (error) {
    return { ok: false, error: failureMessage(error) };
  }
  if (access.status !== "authorized") {
    return {
      ok: false,
      error:
        access.status === "forbidden"
          ? "No tienes permiso para administrar el equipo."
          : "La sesión expiró. Inicia sesión nuevamente.",
    };
  }
  if (id === access.user.id && (input.role !== "matrix_admin" || !input.active)) {
    return {
      ok: false,
      error: "No puedes quitarte tu propio rol de administrador activo.",
    };
  }

  let supabase;
  try {
    supabase = await createClient();
  } catch (error) {
    return { ok: false, error: failureMessage(error) };
  }

  let currentProfile;
  try {
    currentProfile = await supabase
      .from("profiles")
      .select("role, active")
      .eq("id", id)
      .maybeSingle();
  } catch (error) {
    return { ok: false, error: failureMessage(error) };
  }
  if (currentProfile.error) {
    return { ok: false, error: currentProfile.error.message };
  }
  if (!currentProfile.data) {
    return {
      ok: false,
      error: "El perfil no existe o no es visible mediante las políticas RLS.",
    };
  }
  if (
    currentProfile.data.role === "matrix_admin" &&
    currentProfile.data.active &&
    (input.role !== "matrix_admin" || !input.active)
  ) {
    let activeAdminCount;
    try {
      activeAdminCount = await supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("role", "matrix_admin")
        .eq("active", true);
    } catch (error) {
      return { ok: false, error: failureMessage(error) };
    }
    if (activeAdminCount.error) {
      return {
        ok: false,
        error: `No se pudo comprobar que quede otro administrador: ${activeAdminCount.error.message}`,
      };
    }
    if (activeAdminCount.count === null) {
      return {
        ok: false,
        error: "No se pudo verificar el número de administradores activos.",
      };
    }
    if (activeAdminCount.count <= 1) {
      return {
        ok: false,
        error: "No se puede quitar o desactivar al único administrador activo.",
      };
    }
  }

  if (agencyId) {
    let agencyResult;
    try {
      agencyResult = await supabase
        .from("agencies")
        .select("id")
        .eq("id", agencyId)
        .eq("active", true)
        .maybeSingle();
    } catch (error) {
      return { ok: false, error: failureMessage(error) };
    }
    if (agencyResult.error) {
      return { ok: false, error: agencyResult.error.message };
    }
    if (!agencyResult.data) {
      return {
        ok: false,
        error: "La agencia no está activa o no es visible mediante RLS.",
      };
    }
  }

  let result;
  try {
    result = await supabase
      .from("profiles")
      .update({
        role: input.role,
        agency_id: agencyId,
        active: input.active,
      })
      .eq("id", id)
      .select("id, role, agency_id, active")
      .maybeSingle();
  } catch (error) {
    return { ok: false, error: failureMessage(error) };
  }
  if (result.error) {
    return {
      ok: false,
      error: `RLS o el esquema no permiten actualizar este perfil: ${result.error.message}`,
    };
  }
  if (!result.data) {
    return {
      ok: false,
      error:
        "No se actualizó ningún perfil. RLS puede permitir lectura pero no UPDATE para este usuario.",
    };
  }

  return { ok: true, data: result.data };
}

export async function inviteTeamMemberAction(
  input: InviteTeamMemberInput,
): Promise<{
  ok: false;
  error: string;
}> {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Los datos de la invitación no son válidos." };
  }
  const email = typeof input?.email === "string" ? input.email.trim() : "";
  const roles: TeamRole[] = [
    "matrix_admin",
    "agency_owner",
    "agency_employee",
  ];
  const agencyId =
    typeof input?.agency_id === "string" ? input.agency_id.trim() : null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !roles.includes(input.role)) {
    return { ok: false, error: "Revisa el correo y el rol seleccionados." };
  }
  if (
    (input.role === "matrix_admin" && agencyId !== null) ||
    (input.role !== "matrix_admin" &&
      (!agencyId ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          agencyId,
        )))
  ) {
    return {
      ok: false,
      error: "El rol debe tener una asignación de agencia coherente.",
    };
  }

  let access;
  try {
    access = await getMatrixAdminAccess();
  } catch (error) {
    return { ok: false, error: failureMessage(error) };
  }
  if (access.status !== "authorized") {
    return {
      ok: false,
      error:
        access.status === "forbidden"
          ? "No tienes permiso para invitar miembros."
          : "La sesión expiró. Inicia sesión nuevamente.",
    };
  }

  if (agencyId) {
    let supabase;
    try {
      supabase = await createClient();
    } catch (error) {
      return { ok: false, error: failureMessage(error) };
    }
    let agencyResult;
    try {
      agencyResult = await supabase
        .from("agencies")
        .select("id")
        .eq("id", agencyId)
        .eq("active", true)
        .maybeSingle();
    } catch (error) {
      return { ok: false, error: failureMessage(error) };
    }
    if (agencyResult.error) {
      return { ok: false, error: agencyResult.error.message };
    }
    if (!agencyResult.data) {
      return {
        ok: false,
        error: "La agencia no está activa o no es visible mediante RLS.",
      };
    }
  }

  return {
    ok: false,
    error:
      "No se envió la invitación: no hay una Edge Function o RPC de invitaciones en supabase/. No se usó una clave de servicio ni se omitió RLS.",
  };
}
