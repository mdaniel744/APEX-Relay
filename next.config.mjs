export default {
  ...(["windows", "standalone"].includes(process.env.APEX_PACKAGE) ? { output: "standalone" } : {}),
  outputFileTracingRoot: process.cwd(),
  distDir: process.env.APEX_LOCAL_PREVIEW === "1" ? ".next-search" : ".next-payments",
  htmlLimitedBots: /.*/,
  devIndicators: false,
  poweredByHeader: false,
  serverExternalPackages: ["postgres", "stripe"],
  experimental: { cpus: 3 },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },

          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};
