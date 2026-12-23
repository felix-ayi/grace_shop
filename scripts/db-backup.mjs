import { spawn } from "node:child_process";
import { createWriteStream, mkdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { once } from "node:events";
import { finished } from "node:stream/promises";

const directory = resolve(process.argv[2] ?? "backups");
mkdirSync(directory, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const file = join(directory, \`grace-shop-\${stamp}.dump\`);
const child = spawn("docker", [
  "compose", "exec", "-T", "db", "sh", "-c",
  'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc',
], { stdio: ["ignore", "pipe", "inherit"] });
const output = createWriteStream(file, { flags: "wx" });
child.stdout.pipe(output);
try {
  const [code] = await once(child, "close");
  await finished(output);
  if (code !== 0) throw new Error(\`pg_dump s’est terminé avec le code \${code}.\`);
  console.info(\`Sauvegarde créée : \${file}\`);
} catch (error) {
  output.destroy();
  rmSync(file, { force: true });
  console.error("Échec de la sauvegarde :", error);
  process.exitCode = 1;
}
