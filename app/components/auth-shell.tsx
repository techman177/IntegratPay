import type { ReactNode } from "react";

export default function AuthShell({
  title,
  description,
  children,
  help,
}: {
  title: string;
  description: string;
  children: ReactNode;
  help?: ReactNode;
}) {
  return (
    <main className="auth-page">
      <section className="auth-intro">
        <a className="auth-brand" href="/login" aria-label="IntegratPay">
          <span className="auth-brand-mark"><i /><i /><i /></span>
          <span>integrat<span>pay</span></span>
        </a>
        <div className="auth-intro-copy">
          <span className="auth-kicker">COBROS MÁS SIMPLES. EQUIPOS MÁS FUERTES.</span>
          <h1>Tu operación,<br />en buenas manos.</h1>
          <p>Una plataforma para que las agencias de transporte turístico gestionen sus cobros con claridad y confianza.</p>
          <div className="auth-proof">
            <span className="auth-proof-icon">✓</span>
            <span><strong>IntegratCore</strong><small>Plataforma matriz de IntegratPay</small></span>
          </div>
        </div>
        <div className="auth-decoration auth-decoration-one" />
        <div className="auth-decoration auth-decoration-two" />
        <p className="auth-copyright">© 2026 IntegratCore · IntegratPay</p>
      </section>

      <section className="auth-form-side">
        <div className="auth-form-wrap">
          <span className="auth-mobile-brand">integrat<span>pay</span></span>
          <span className="auth-small-label">PORTAL ADMINISTRATIVO</span>
          <h2>{title}</h2>
          <p className="auth-description">{description}</p>
          {children}
          {help}
        </div>
      </section>
    </main>
  );
}
