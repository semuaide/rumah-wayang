import { defineConfig } from "vite";

export default defineConfig({
  base: "/rumah-wayang/",
  server: {
    host: "127.0.0.1",
    port: 4177
  },
  preview: {
    host: "127.0.0.1",
    port: 4177
  },
  build: {
    outDir: "dist",
    assetsDir: "assets",
    target: "es2022"
  }
});
