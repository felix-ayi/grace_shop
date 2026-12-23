import assert from "node:assert/strict";

const baseUrl =
  process.env.SMOKE_URL ?? process.env.APP_URL ?? "http://localhost:3000";

async function main() {
  const home = await fetch(new URL("/", baseUrl));
  assert.equal(home.status, 200, "La page d’accueil doit répondre 200.");
  assert.equal(home.headers.get("x-content-type-options"), "nosniff");
  assert.equal(home.headers.get("x-frame-options"), "DENY");
  assert.equal(home.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
  console.info("OK  / et en-têtes de sécurité");

  const login = await fetch(new URL("/login", baseUrl));
  assert.equal(login.status, 200, "La page de connexion doit répondre 200.");
  const loginMarkup = await login.text();
  assert.match(loginMarkup, /Identifiant/, "Le formulaire doit demander l’identifiant.");
  assert.match(loginMarkup, /Mot de passe/, "Le formulaire doit demander le mot de passe.");
  console.info("OK  /login");

  const privatePage = await fetch(new URL("/app", baseUrl), {
    redirect: "manual",
  });
  assert.equal(privatePage.status, 307, "L’espace privé doit rediriger sans session.");
  assert.equal(
    new URL(privatePage.headers.get("location"), baseUrl).pathname,
    "/login",
  );
  console.info("OK  /app sans cookie");

  const privateProducts = await fetch(new URL("/app/products", baseUrl), {
    redirect: "manual",
  });
  assert.equal(
    privateProducts.status,
    307,
    "Le catalogue privé doit rediriger sans session.",
  );
  assert.equal(
    new URL(privateProducts.headers.get("location"), baseUrl).pathname,
    "/login",
  );
  console.info("OK  /app/products sans cookie");

  const crossSiteLogin = await fetch(new URL("/api/auth/login", baseUrl), {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: "username=smoke&password=not-a-real-password",
    redirect: "manual",
  });
  assert.equal(
    crossSiteLogin.status,
    403,
    "La connexion doit refuser une requête sans origine autorisée.",
  );
  console.info("OK  POST /api/auth/login sans origine");
}

main().catch((error) => {
  console.error("Échec du smoke test :", error);
  process.exitCode = 1;
});
