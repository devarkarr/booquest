import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 90000,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:3396",

    launchOptions: {
      executablePath:
        process.env.BRAVE_PATH ||
        "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
      args: [
        "--use-gl=angle",
        "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader",
      ],
    },
  },
  webServer: {
    command: "pnpm exec next start -p 3396",
    url: "http://127.0.0.1:3396",
    reuseExistingServer: false,
    timeout: 60000,
  },
});
