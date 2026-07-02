import { tanstackRouter } from "@tanstack/router-plugin/vite";
import viteTsConfigPaths from "vite-tsconfig-paths";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    // Code-splitting automatico por rota: cada rota vira um chunk sob demanda,
    // eliminando o bundle monolitico. Deve vir antes dos demais plugins.
    tanstackRouter({ target: "react", autoCodeSplitting: true }),
    viteTsConfigPaths(),
    tailwindcss(),
  ],
});
