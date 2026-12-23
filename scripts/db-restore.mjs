import { spawn } from "node:child_process";
import { createReadStream, existsSync, resolve } from "node:fs";
import { basename } from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { once } from "node:events";

const file = process.argv[2];
if (!file) {
  console.error("Usage : npm run db:restore -- <fichier.dump>");
  process.exit(2);
}
const absolute = resolve(file);
if (!existsSync(absolute)) {
  console.error(\`Fichier introuvable : \${absolute}\`);
  process.exit(2);
}
const readline = createInterface({ input: stdin, output: stdout });
const answer = await readline.question(
  \`ATTENTION : la restauration va remplacer les objets de la base de données par le contenu de « \${basename(absolute)} ». Tapez RESTORE pour confirmer : \`,
);
readline.close();
if (answer !== "RESTORE") {
  console.info("Restauration annulée.");
  process.exit(0);
}
const child = spawn("docker", [
  "compose", "exec", "-T", "db", "sh", "-c",
  'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner --no-privileges',
], { stdio: ["pipe", "inherit", "inherit"] });
createReadStream(absolute).pipe(child.stdin);
const [code] = await once(child, "close");
if (code !== 0) {
  console.error(\`pg_restore s’est terminé avec le code \${code}.\`);
  process.exitCode = code ?? 1;
} else {
  console.info("Restauration terminée.");
}
