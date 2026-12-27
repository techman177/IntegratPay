"use client";

import { useEffect, useRef, useState } from "react";

type WesternUnionCardProps = {
  recipientName: string;
  country: string;
  city: string;
  phone: string;
  amount: string;
};

export default function WesternUnionCard({
  recipientName,
  country,
  city,
  phone,
  amount,
}: WesternUnionCardProps) {
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">(
    "idle",
  );
  const timeout = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timeout.current !== null) window.clearTimeout(timeout.current);
    },
    [],
  );

  async function copyDetails() {
    const details = [
      `Beneficiario: ${recipientName}`,
      `País: ${country}`,
      `Ciudad: ${city}`,
      `Teléfono: ${phone}`,
      `Monto: ${amount} USD`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(details);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }

    if (timeout.current !== null) window.clearTimeout(timeout.current);
    timeout.current = window.setTimeout(() => setCopyStatus("idle"), 2500);
  }

  return (
    <section className="western-union-card" aria-label="Datos del beneficiario">
      <h2>Datos para Western Union</h2>
      <dl className="western-union-details">
        <div>
          <dt>Beneficiario</dt>
          <dd>{recipientName}</dd>
        </div>
        <div>
          <dt>País</dt>
          <dd>{country}</dd>
        </div>
        <div>
          <dt>Ciudad</dt>
          <dd>{city}</dd>
        </div>
        <div>
          <dt>Teléfono</dt>
          <dd>{phone}</dd>
        </div>
      </dl>
      <button
        className="western-union-copy"
        type="button"
        onClick={copyDetails}
      >
        {copyStatus === "copied"
          ? "✓ Copiado"
          : copyStatus === "error"
            ? "No se pudo copiar"
            : "Copiar datos"}
      </button>
      <p className="western-union-note">
        Copia estos datos, pulsa el botón de abajo y pégalos en la página de
        Western Union.
      </p>
      <span className="western-union-copy-status" role="status" aria-live="polite">
        {copyStatus === "error" ? "No se pudo copiar. Inténtalo de nuevo." : ""}
      </span>
    </section>
  );
}
