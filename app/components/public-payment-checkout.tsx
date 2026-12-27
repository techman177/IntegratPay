"use client";

import { useState } from "react";
import type { PublicPaymentMethod } from "@/lib/payments/methods";
import WesternUnionCard from "@/components/WesternUnionCard";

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
    cardPayment: string;
    westernUnionPayment: string;
    westernUnionInstructions: string;
    unavailable: string;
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
    acceptToPay: "Acepta la política para habilitar el botón de pago.",
    cardPayment: "Pagar con tarjeta",
    westernUnionPayment: "Pagar con Western Union",
    westernUnionInstructions:
      "Envía el pago con los datos que te proporcionará la agencia y comparte el comprobante por WhatsApp.",
    unavailable: "Este enlace ya no está disponible para pagos.",
  },
  en: {
    title: "Cancellation policy",
    language: "Language",
    policy:
      "If you need to cancel or change the transfer, contact the agency as soon as possible. If you do not show up at the agreed pickup point and time (no-show), the agency may end the service. Waiting is limited to the time confirmed by the agency; contact the agency to coordinate flight changes or delays. Changes are subject to availability and the agency's confirmation.",
    contact:
      "For flight changes or delays, contact the agency directly using the details it provided.",
    accept: "I accept the transfer cancellation policy",
    acceptToPay: "Accept the policy to enable the payment button.",
    cardPayment: "Pay by card",
    westernUnionPayment: "Pay with Western Union",
    westernUnionInstructions:
      "Send the payment using the details provided by the agency and share the receipt via WhatsApp.",
    unavailable: "This link is no longer available for payments.",
  },
  it: {
    title: "Politica di cancellazione",
    language: "Lingua",
    policy:
      "Se devi cancellare o modificare il trasferimento, contatta l'agenzia il prima possibile. Se non ti presenti (no-show) nel luogo e all'ora concordati, l'agenzia potrà terminare il servizio. L'attesa è limitata al tempo confermato dall'agenzia; per modifiche del volo o ritardi, contatta l'agenzia per coordinarti. Le modifiche sono soggette a disponibilità e alla conferma dell'agenzia.",
    contact:
      "Per modifiche del volo o ritardi, contatta direttamente l'agenzia usando i recapiti che ti ha fornito.",
    accept: "Accetto la politica di cancellazione del trasferimento",
    acceptToPay: "Accetta la politica per abilitare il pulsante di pagamento.",
    cardPayment: "Paga con carta",
    westernUnionPayment: "Paga con Western Union",
    westernUnionInstructions:
      "Invia il pagamento con i dati forniti dall'agenzia e condividi la ricevuta tramite WhatsApp.",
    unavailable: "Questo link non è più disponibile per i pagamenti.",
  },
};

export default function PublicPaymentCheckout({
  methods,
  canPay,
  amount,
}: {
  methods: PublicPaymentMethod[];
  canPay: boolean;
  amount: string;
}) {
  const [language, setLanguage] = useState<PolicyLanguage>("es");
  const [accepted, setAccepted] = useState(false);
  const copy = policyText[language] ?? policyText.es;
  const cardMethod = canPay
    ? methods.find(
        (method) =>
          method.enabled &&
          method.href?.startsWith("https://") &&
          (method.id === "wetravel" ||
            method.id === "handypay" ||
            method.id === "pagadito"),
      )
    : undefined;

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
                setLanguage(value === "en" || value === "it" ? value : "es");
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
      </section>

      <section
        className="public-payment-actions"
        aria-label="Opciones de pago"
      >
        {!canPay ? (
          <p className="public-payment-state">{copy.unavailable}</p>
        ) : (
          <>
            {!cardMethod && (
              <WesternUnionCard
                recipientName="Hansel Gernan Reyes de los Santos"
                country="República Dominicana"
                city="Santo Domingo Este"
                phone="829-905-0903"
                amount={amount}
              />
            )}
            {!accepted && (
              <p className="public-payment-accept-required" role="status">
                {copy.acceptToPay}
              </p>
            )}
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
            {cardMethod && accepted ? (
              <a
                className="public-payment-primary"
                href={cardMethod.href ?? undefined}
                target="_blank"
                rel="noopener noreferrer"
              >
                <strong>{copy.cardPayment}</strong>
                <small>{cardMethod.name}</small>
              </a>
            ) : cardMethod ? (
              <button
                className="public-payment-primary"
                type="button"
                disabled
                aria-disabled="true"
              >
                <strong>{copy.cardPayment}</strong>
                <small>{cardMethod.name}</small>
              </button>
            ) : accepted ? (
              <a
                className="public-payment-primary"
                href="https://www.westernunion.com/us/en/web/send-money/start"
                target="_blank"
                rel="noopener noreferrer"
              >
                <strong>{copy.westernUnionPayment}</strong>
              </a>
            ) : (
              <button
                className="public-payment-primary"
                type="button"
                disabled
                aria-disabled="true"
              >
                <strong>{copy.westernUnionPayment}</strong>
              </button>
            )}
            {!cardMethod && (
              <p className="public-payment-instructions">
                {copy.westernUnionInstructions}
              </p>
            )}
          </>
        )}
      </section>
    </>
  );
}
