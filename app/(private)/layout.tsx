import type { ReactNode } from "react";
import { Suspense } from "react";
import { io } from "next/cache";
import {
  getMatrixAdminAccess,
  redirectForMatrixAdminAccess,
} from "@/lib/auth/matrix-admin";

export default function PrivateLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <Suspense fallback={<PrivateLoading />}>
      <ValidateAccess>{children}</ValidateAccess>
    </Suspense>
  );
}

async function ValidateAccess({ children }: Readonly<{ children: ReactNode }>) {
  await io();
  const access = await getMatrixAdminAccess();

  if (access.status !== "authorized") {
    redirectForMatrixAdminAccess(access);
  }

  return children;
}

function PrivateLoading() {
  return (
    <main className="auth-loading">
      <span className="auth-brand-mark"><i /><i /><i /></span>
      <span>Validando tu acceso seguro...</span>
    </main>
  );
}
