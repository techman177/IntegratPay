"use client";

import { useState } from "react";
import type { PublicPaymentMethod } from "@/lib/payments/methods";

type PolicyLanguage = "es" | "en" | "it";

const policyText: Record<
  PolicyLanguage,
  {
    title: string;
    language: string;
    policy: string;
    contact: string;
    accept: string;
    acceptToPay: string;
  }
> = {
  es: {
    title: "Política de cancelación",
    language: "Idioma",
    policy:
      "Si necesitas cancelar o cambiar el traslado, contacta a la agencia cuanto antes. Si no te presentas (no-show) en el punto y hora acordados, la agencia podrá dar por terminado el servicio. La espera se limita al tiempo confirmado por la agencia; para cambios de vuelo o retrasos, avisa a la agencia para coordinar. Los cambios están sujetos a disponibilidad y confirmación de la agencia.",
    contact:
      "Para cambios de vuelo o retrasos, contacta directamente a la agencia con los datos que te proporcionó.",
    accept: "Acepto la política de cancelación del traslado",
    acceptToPay: "Acepta la política para habilitar las opciones de pago.",
  },
  en: {
    title: "Cancellation policy",
    language: "Language",
    policy:
      "If you need to cancel or change the transfer, contact the agency as soon as possible. If you do not show up at the agreed pickup point and time (no-show), the agency may end the service. Waiting is limited to the time confirmed by the agency; contact the agency to coordinate flight changes or delays. Changes are subject to availability and the agency's confirmation.",
    contact:
      "For flight changes or delays, contact the agency directly using the details it provided.",
    accept: "I accept the transfer cancellation policy",
    acceptToPay: "Accept the policy to enable the payment options.",
  },
  it: {
    title: "Politica di cancellazione",
    language: "Lingua",
    policy:
      "Se devi cancellare o modificare il trasferimento, contatta l'agenzia il prima possibile. Se non ti presenti (no-show) nel luogo e all'ora concordati, l'agenzia potrà terminare il servizio. L'attesa è limitata al tempo confermato dall'agenzia; per modifiche del volo o ritardi, contatta l'agenzia per coordinarti. Le modifiche sono soggette a disponibilità e alla conferma dell'agenzia.",
    contact:
      "Per modifiche del volo o ritardi, contatta direttamente l'agenzia usando i recapiti che ti ha fornito.",
    accept: "Accetto la politica di cancellazione del trasferimento",
    acceptToPay: "Accetta la politica per abilitare le opzioni di pagamento.",
  },
};

export default function PublicPaymentCheckout({
  methods,
}: {
  methods: PublicPaymentMethod[];
}) {
  const [language, setLanguage] = useState<PolicyLanguage>("es");
  const [accepted, setAccepted] = useState(false);
  const copy = policyText[language] ?? policyText.es;

  return (
    <>
      <section
        className="public-cancellation-policy"
        aria-labelledby="public-cancellation-title"
      >
        <div className="public-cancellation-heading">
          <h2 id="public-cancellation-title">{copy.title}</h2>
          <label
            className="public-policy-language"
            htmlFor="public-policy-language"
          >
            <span>{copy.language}</span>
            <select
              id="public-policy-language"
              value={language}
              onChange={(event) => {
                const value = event.target.value;
                setLanguage(
                  value === "en" || value === "it" ? value : "es",
                );
              }}
            >
              <option value="es">ES</option>
              <option value="en">EN</option>
              <option value="it">IT</option>
            </select>
          </label>
        </div>
        <p>{copy.policy}</p>
        <p className="public-policy-contact">{copy.contact}</p>
        <label className="public-policy-accept">
          <input
            type="checkbox"
            checked={accepted}
            required
            aria-required="true"
            onChange={(event) => setAccepted(event.target.checked)}
          />
          <span>{copy.accept}</span>
        </label>
      </section>

      <section
        className="public-payment-methods"
        aria-label="Opciones de pago"
      >
        <h2>Elige cómo pagar</h2>
        {!accepted && (
          <p className="public-payment-accept-required" role="status">
            {copy.acceptToPay}
          </p>
        )}
        {methods.map((method) => {
          const content = (
            <>
              <span>
                <strong>{method.name}</strong>
                <small>{method.description}</small>
              </span>
              {method.detail && <code>{method.detail}</code>}
              {!method.enabled && (
                <small className="public-method-coming-soon">
                  Próximamente
                </small>
              )}
            </>
          );

          if (accepted && method.enabled && method.href) {
            return (
              <a
                className="public-payment-method public-payment-method-enabled"
                href={method.href}
                key={method.id}
                target="_blank"
                rel="noopener noreferrer"
              >
                {content}
              </a>
            );
          }

          return (
            <div
              className={`public-payment-method${accepted && method.enabled ? " public-payment-method-enabled" : ""}`}
              aria-disabled={!accepted || !method.enabled}
              key={method.id}
            >
              {content}
            </div>
          );
        })}
      </section>
    </>
  );
}
