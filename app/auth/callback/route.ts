import { NextResponse, type NextRequest } from "next/server";
import { logAuthDiagnostic } from "@/lib/auth/diagnostics";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const next = searchParams.get("next");

  let supabase;
  try {
    supabase = await createClient();
  } catch (error) {
    logAuthDiagnostic("recovery-callback-client-failed", error);
    return redirectTo(request, "/forgot-password?error=callback");
  }

  try {
    if (code) {
      const { error: exchangeError } =
        await supabase.auth.exchangeCodeForSession(code);
      if (exchangeError) {
        logAuthDiagnostic("recovery-callback-code-exchange-failed", exchangeError);
        return redirectTo(request, "/forgot-password?error=callback");
      }
    } else if (tokenHash && type === "recovery") {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: "recovery",
      });
      if (verifyError) {
        logAuthDiagnostic("recovery-callback-token-verification-failed", verifyError);
        return redirectTo(request, "/forgot-password?error=callback");
      }
    } else {
      return redirectTo(request, "/forgot-password?error=callback");
    }
  } catch (error) {
    logAuthDiagnostic("recovery-callback-threw", error);
    return redirectTo(request, "/forgot-password?error=callback");
  }

  return redirectTo(
    request,
    next === "/reset-password" ? "/reset-password" : "/",
  );
}

function redirectTo(request: NextRequest, path: string) {
  return NextResponse.redirect(new URL(path, request.url));
}
