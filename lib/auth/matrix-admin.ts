import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  classifySupabaseFailure,
  getSafeDiagnostic,
  logAuthDiagnostic,
} from "@/lib/auth/diagnostics";
import { SupabaseConfigurationError } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

type ServerSupabaseClient = SupabaseClient;

type MatrixAdminProfile = {
  role: string;
  active: boolean;
  full_name: string | null;
  email: string | null;
};

type ProfileCheck =
  | { status: "authorized"; profile: MatrixAdminProfile }
  | { status: "profile-unavailable" }
  | { status: "forbidden" }
  | {
      status: "profile-error";
      reason: "rls" | "schema" | "network" | "query";
      code: string | null;
    };

export type MatrixAdminAccess =
  | { status: "unauthenticated" }
  | { status: "configuration-error" }
  | {
      status: "session-error";
      reason: "configuration" | "network" | "unavailable" | "other";
    }
  | { status: "profile-unavailable" }
  | { status: "forbidden" }
  | {
      status: "profile-error";
      reason: "rls" | "schema" | "network" | "query";
      code: string | null;
    }
  | {
      status: "authorized";
      user: { id: string; email: string | null };
      profile: MatrixAdminProfile;
    };

export function redirectForMatrixAdminAccess(
  access: Exclude<MatrixAdminAccess, { status: "authorized" }>,
): never {
  if (access.status === "unauthenticated") {
    redirect("/login");
  }

  if (access.status === "configuration-error") {
    redirect("/login?error=config");
  }

  if (access.status === "session-error") {
    const error =
      access.reason === "configuration"
        ? "config"
        : access.reason === "network"
          ? "network"
          : access.reason === "unavailable"
            ? "unavailable"
            : "session";
    redirect(`/login?error=${error}`);
  }

  if (access.status === "profile-unavailable") {
    redirect("/login?error=profile");
  }

  if (access.status === "forbidden") {
    redirect("/login?error=role");
  }

  if (access.status === "profile-error") {
    const error =
      access.reason === "rls"
        ? "rls"
        : access.reason === "schema"
          ? "schema"
          : access.reason === "network"
            ? "network"
            : "profile-query";
    redirect(`/login?error=${error}`);
  }

  redirect("/login?error=session");
}

export async function checkMatrixAdminProfile(
  supabase: ServerSupabaseClient,
  userId: string,
): Promise<ProfileCheck> {
  let profile: MatrixAdminProfile | null;
  let queryError: unknown;

  try {
    const result = await supabase
      .from("profiles")
      .select("role, active, full_name, email")
      .eq("id", userId)
      .maybeSingle();
    profile = result.data;
    queryError = result.error;
  } catch (error) {
    queryError = error;
    profile = null;
  }

  if (queryError) {
    const diagnostic = logAuthDiagnostic("matrix-profile-read-failed", queryError);
    const reason = getProfileErrorReason(queryError);
    return {
      status: "profile-error",
      reason,
      code: diagnostic.code,
    };
  }

  if (!profile) {
    logAuthDiagnostic("matrix-profile-not-visible", {
      name: "ProfileNotVisible",
      code: "PROFILE_NOT_VISIBLE",
      status: null,
    });
    return { status: "profile-unavailable" };
  }

  if (!profile.active || profile.role !== "matrix_admin") {
    return { status: "forbidden" };
  }

  return {
    status: "authorized",
    profile,
  };
}

export const getMatrixAdminAccess = cache(
  async (): Promise<MatrixAdminAccess> => {
    let supabase: ServerSupabaseClient;
    try {
      supabase = await createClient();
    } catch (error) {
      if (!(error instanceof SupabaseConfigurationError)) {
        throw error;
      }
      logAuthDiagnostic("matrix-supabase-config-invalid", error);
      return { status: "configuration-error" };
    }

    let user: { id: string; email?: string } | null = null;
    let sessionError: unknown;
    try {
      const result = await supabase.auth.getUser();
      user = result.data.user;
      sessionError = result.error;
    } catch (error) {
      sessionError = error;
    }

    if (sessionError) {
      if (
        sessionError instanceof Error &&
        sessionError.name === "AuthSessionMissingError"
      ) {
        return { status: "unauthenticated" };
      }
      logAuthDiagnostic("matrix-session-validation-failed", sessionError);
      return {
        status: "session-error",
        reason: classifySessionFailure(sessionError),
      };
    }

    if (!user) {
      return { status: "unauthenticated" };
    }

    const profileCheck = await checkMatrixAdminProfile(supabase, user.id);
    if (profileCheck.status !== "authorized") {
      return profileCheck;
    }

    return {
      status: "authorized",
      user: { id: user.id, email: user.email ?? null },
      profile: profileCheck.profile,
    };
  },
);

function getProfileErrorReason(
  error: unknown,
): "rls" | "schema" | "network" | "query" {
  const { code } = getSafeDiagnostic(error);

  if (code === "42501" || code?.startsWith("PGRST3")) {
    return "rls";
  }

  if (
    code === "42P01" ||
    code === "42703" ||
    code === "PGRST200" ||
    code === "PGRST204" ||
    code === "PGRST205"
  ) {
    return "schema";
  }

  if (classifySupabaseFailure(error) === "network") {
    return "network";
  }

  return "query";
}

function classifySessionFailure(
  error: unknown,
): "configuration" | "network" | "unavailable" | "other" {
  const kind = classifySupabaseFailure(error);
  if (kind === "configuration" || kind === "network" || kind === "unavailable") {
    return kind;
  }
  return "other";
}
