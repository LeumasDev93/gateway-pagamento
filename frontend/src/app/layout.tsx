import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Gateway SISP", description: "Gateway de pagamentos SISP / Vinti4 para empresas" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
