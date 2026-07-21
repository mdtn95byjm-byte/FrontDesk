import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  server: {
    port: 3000,
    host: true,
    // The site is reverse-proxied behind <label>.<PUBLIC_SITE_DOMAIN>; the proxy
    // masks the Host to localhost:3000, but accept any host so a dev server never
    // rejects a proxied request with "Blocked request".
    allowedHosts: true,
  },
  plugins: [
    tailwindcss(),
    tsConfigPaths({
      projects: ["./tsconfig.json"],
    }),
    tanstackStart(),
    viteReact(),
  ],
  define: {
    // Expose Clerk env vars to client code via process.env.* (NEXT_PUBLIC_ convention).
    // Hardcoded keys — the Clerk card produces concatenated env vars.
    "process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY": JSON.stringify(
      "pk_test_bW92ZWQta29hbGEtNi5jbGVyay5hY2NvdW50cy5kZXYk",
    ),
    "process.env.NEXT_PUBLIC_CLERK_SIGN_IN_URL": JSON.stringify("/sign-in"),
    "process.env.NEXT_PUBLIC_CLERK_SIGN_UP_URL": JSON.stringify("/sign-up"),
    "process.env.NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL": JSON.stringify("/onboarding"),
    "process.env.NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL": JSON.stringify("/onboarding"),
  },
});
