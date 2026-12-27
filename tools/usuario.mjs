// Crea la línea de un usuario del panel privado para la variable PANEL_USERS.
// Uso: npm run usuario -- correo@ejemplo.com
// Pide la contraseña sin mostrarla y escribe "correo:sal:hash". La contraseña no se guarda.
// Con varios usuarios, une las líneas con ";" en PANEL_USERS.
import { pbkdf2Sync, randomBytes } from "node:crypto";
import { createInterface } from "node:readline";

const ITERATIONS = 100_000; // igual que PBKDF2_ITERATIONS en src/lib/auth/session.ts
const email = (process.argv[2] ?? "").trim().toLowerCase();
if (!email.includes("@")) {
  console.error("Uso: npm run usuario -- correo@ejemplo.com");
  process.exit(1);
}

function ask(question) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => rl.output.write(s.startsWith(question) ? s : "");
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

const password = await ask("Contraseña (mínimo 12 caracteres): ");
if (password.length < 12) {
  console.error("La contraseña debe tener al menos 12 caracteres.");
  process.exit(1);
}
if ((await ask("Repítela: ")) !== password) {
  console.error("No coinciden.");
  process.exit(1);
}
const salt = randomBytes(18).toString("base64url");
const hash = pbkdf2Sync(password, salt, ITERATIONS, 32, "sha256").toString("base64url");
console.log("\nAgrega esta línea a PANEL_USERS (separa usuarios con ;):\n");
console.log(`${email}:${salt}:${hash}`);
