/**
 * Cria o primeiro administrador de uma instalação nova (banco vazio).
 *
 *   DATABASE_URL="postgres://..." npm run criar-admin -- --email pessoa@empresa.com --nome "Nome Completo"
 *
 * Gera uma senha temporária, mostrada uma única vez, e a pessoa é obrigada a trocá-la no primeiro acesso.
 * Recusa-se a rodar se o banco já tiver um administrador (use --forcar para criar outro). Não lê o .env.local
 * de propósito: o endereço do banco vem sempre do comando, para nunca atingir o banco errado sem querer.
 */
import { eq } from "drizzle-orm";
import { db, pool } from "../src/db/index";
import { userProfiles } from "../src/db/schema";
import { validateUserAccount } from "../src/modules/users/domain/access";
import { normalizeEmail } from "../src/modules/users/domain/rules";
import { generateTemporaryPassword, hashPassword } from "../src/shared/security/password";

function option(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main(): Promise<number> {
  const name = option("nome")?.trim() ?? "";
  const email = normalizeEmail(option("email") ?? "");
  const checked = validateUserAccount({ name, email, role: "Administrador", department: "Administração", accessLevel: "admin" });
  if (!checked.isValid) {
    console.error("Dados inválidos:", Object.values(checked.errors).join(" "));
    console.error('Uso: npm run criar-admin -- --email pessoa@empresa.com --nome "Nome Completo"');
    return 1;
  }

  const admins = await db.select({ email: userProfiles.email }).from(userProfiles).where(eq(userProfiles.accessLevel, "admin"));
  if (admins.length > 0 && !process.argv.includes("--forcar")) {
    console.error(`Este banco já tem ${admins.length} administrador(es). Para criar mais um, use --forcar.`);
    return 1;
  }
  const [same] = await db.select({ id: userProfiles.id }).from(userProfiles).where(eq(userProfiles.email, email));
  if (same) {
    console.error("Já existe um usuário com esse e-mail.");
    return 1;
  }

  const password = generateTemporaryPassword();
  await db.insert(userProfiles).values({
    name,
    email,
    role: "Administrador",
    department: "Administração",
    passwordHash: await hashPassword(password),
    accessLevel: "admin",
    active: true,
    mustChangePassword: true,
  });
  console.log(`Administrador criado: ${name} <${email}>`);
  console.log(`Senha temporária (aparece só agora): ${password}`);
  return 0;
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error) => {
    console.error("Falha ao criar o administrador:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
