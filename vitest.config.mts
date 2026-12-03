import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  test: {
    include:
      mode === "historical-baseline"
        ? ["test/audit-baseline.proof.ts"]
        : ["test/**/*.test.{ts,tsx}"],
    maxWorkers: 1,
    fileParallelism: false,
    environment: "node",
  },
}));
