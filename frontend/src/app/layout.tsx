import type { Metadata } from "next";
import "./globals.css";
import { Avisos } from "@/components/Avisos";

export const metadata: Metadata = { title: "Gateway SISP", description: "Gateway de pagamentos SISP / Vinti4 para empresas" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt">
      <body className="min-h-screen antialiased">{children}<Avisos /></body>
    </html>
  );
}
