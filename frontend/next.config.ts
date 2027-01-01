import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // O Dockerfile usa a versão autónoma, sem node_modules
  output: process.env.STANDALONE ? "standalone" : undefined,
  poweredByHeader: false,
  // Logótipos: a imagem é reduzida no browser, mas o pedido pode trazer o ficheiro original se isso falhar
  experimental: { serverActions: { bodySizeLimit: "12mb" } },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
