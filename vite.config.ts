import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const abuseIpDbProxy = {
  "/api/v2": {
    target: "https://api.abuseipdb.com",
    changeOrigin: true,
    secure: false,
    headers: {
      Accept: "application/json",
    },
  },
};

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: abuseIpDbProxy,
  },
  preview: {
    proxy: abuseIpDbProxy,
  },
});
