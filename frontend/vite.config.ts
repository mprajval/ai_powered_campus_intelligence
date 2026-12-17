import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    watch: {
      ignored: ["**/public/videos/Create_simple_animation_0f40af61.mp4"],
    },
  },
});