import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "IntegratPay | Cobros para agencias",
  description: "Gestiona links de cobro y reservas de tu agencia con IntegratPay.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
