"use client";

import Image from "next/image";
import { useState } from "react";

function safeLogoUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname && !url.username && !url.password
      ? value
      : null;
  } catch {
    return null;
  }
}

export default function AgencyLogo({
  logoUrl,
  alt,
  size = "default",
}: {
  logoUrl: string | null;
  alt: string;
  size?: "default" | "public";
}) {
  const safeUrl = safeLogoUrl(logoUrl);
  const [failedUrl, setFailedUrl] = useState("");

  return (
    <span className={`agency-brand-logo agency-brand-logo-${size}`}>
      {safeUrl && failedUrl !== safeUrl ? (
        <Image
          src={safeUrl}
          alt={alt}
          width={size === "public" ? 42 : 38}
          height={size === "public" ? 42 : 38}
          unoptimized
          onError={() => setFailedUrl(safeUrl)}
        />
      ) : (
        <span className="auth-brand-mark" aria-label="IntegratPay">
          <i />
          <i />
          <i />
        </span>
      )}
    </span>
  );
}
