import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";

const baseUrl = "http://127.0.0.1:3200";
const hcaptchaTestSecret = "0x0000000000000000000000000000000000000000";
const argumentsFromCli = process.argv.slice(2).filter((argument, index) => !(index === 0 && argument === "--"));
const failureMode = argumentsFromCli.includes("--captcha-fail");
const testArguments = argumentsFromCli.filter((argument) => argument !== "--captcha-fail");
const baseEnv = {
  ...process.env,
  SUPABASE_TELEMETRY_DISABLED: "1",
  SUPABASE_NO_UPDATE_NOTIFIER: "1",
};

function runCli(argumentsForCli, visible = false) {
  const result = spawnSync("pnpm", ["dlx", "supabase@3.4.0", ...argumentsForCli], {
    encoding: "utf8",
    env: { ...baseEnv, SUPABASE_AUTH_CAPTCHA_SECRET: hcaptchaTestSecret },
    stdio: visible ? "inherit" : "pipe",
  });
  if (result.status !== 0) {
    const label = argumentsForCli.join(" ");
    throw new Error(`Falló Supabase local (${label}); salida con claves filtrada.`);
  }
  if (argumentsForCli[0] === "start") process.stdout.write("Supabase local iniciado; claves CLI ocultas.\n");
}

function getLocalValues() {
  const status = spawnSync("pnpm", ["dlx", "supabase@3.4.0", "status", "--output", "env"], {
    encoding: "utf8",
    env: baseEnv,
  });
  if (status.status !== 0) throw new Error("No fue posible comprobar la pila Supabase local.");

  const values = Object.fromEntries(
    status.stdout.split(/\r?\n/).flatMap((line) => {
      const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (!match) return [];
      const value = match[2].startsWith('"') ? JSON.parse(match[2]) : match[2];
      return [[match[1], value]];
    }),
  );
  if (
    values.API_URL !== "http://127.0.0.1:54321"
    || typeof values.PUBLISHABLE_KEY !== "string"
    || typeof values.SERVICE_ROLE_KEY !== "string"
  ) {
    throw new Error("La salida no confirma el endpoint Supabase local esperado.");
  }
  return values;
}

function runBuildAndE2E(values) {
  const testEnv = {
    ...baseEnv,
    NEXT_PUBLIC_SITE_URL: baseUrl,
    NEXT_PUBLIC_SUPABASE_URL: values.API_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: values.PUBLISHABLE_KEY,
    NEXT_PUBLIC_HCAPTCHA_SITE_KEY: "10000000-ffff-ffff-ffff-000000000001",
    SUPABASE_SERVICE_ROLE_KEY: values.SERVICE_ROLE_KEY,
    PARADISE_IDENTITY_DEMO_ENABLED: "true",
    PARADISE_DEPLOYMENT_ENV: "development",
    CRON_SECRET: randomBytes(32).toString("hex"),
    LOCAL_MAILPIT_URL: values.MAILPIT_URL,
    LOCAL_HCAPTCHA_MODE: failureMode ? "fail" : "pass",
  };
  process.stdout.write("Validando build y E2E contra Supabase local y Mailpit; las claves quedan filtradas.\n");
  const build = spawnSync("pnpm", ["build"], { stdio: "inherit", env: testEnv });
  if (build.status !== 0) return build.status ?? 1;

  const playwrightCommand = failureMode
    ? ["exec", "playwright", "test", "--workers=1", "e2e/auth.spec.ts", "-g", "token CAPTCHA falso"]
    : testArguments.length
      ? ["exec", "playwright", "test", "--workers=1", ...testArguments]
      : ["test:e2e"];
  return spawnSync("pnpm", playwrightCommand, { stdio: "inherit", env: testEnv }).status ?? 1;
}

let exitCode = 1;
try {
  if (failureMode) {
    process.stdout.write("Preparando el escenario local de rechazo hCaptcha; la base de datos se conserva.\n");
    runCli(["stop"]);
    runCli(["start", "--exclude", "logflare,vector"]);
  } else {
    process.stdout.write("Preparando Auth local con claves hCaptcha de prueba; la base de datos se conserva.\n");
    runCli(["stop"]);
    runCli(["start", "--exclude", "logflare,vector"]);
  }

  const values = getLocalValues();
  exitCode = runBuildAndE2E(values);
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : "Falló la prueba local."}\n`);
  exitCode = 1;
} finally {
  if (failureMode) {
    try {
      process.stdout.write("Restaurando Auth local con las claves hCaptcha de prueba; la base de datos se conserva.\n");
      runCli(["stop"]);
      runCli(["start", "--exclude", "logflare,vector"]);
    } catch (error) {
      process.stderr.write(`${error instanceof Error ? error.message : "No se pudo restaurar Auth local."}\n`);
      exitCode = 1;
    }
  }
}

process.exit(exitCode);
