import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// An experiment on its own: no games server, no gateway, nothing deployed.
export default defineConfig({
  plugins: [react()],
  server: { port: Number(process.env.PORT) || 5190 },
  preview: { port: Number(process.env.PORT) || 5190 }
});
