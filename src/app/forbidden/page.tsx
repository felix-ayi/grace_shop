import Link from "next/link";

export default function ForbiddenPage() {
  return (
    <main className="auth-shell">
      <section className="auth-card" aria-labelledby="forbidden-title">
        <p className="eyebrow">Accès protégé</p>
        <h1 className="auth-title" id="forbidden-title">
          Cette page n’est pas accessible avec votre rôle.
        </h1>
        <p className="auth-description">
          Si vous pensez qu’il s’agit d’une erreur, demandez à l’administratrice
          de vérifier vos permissions.
        </p>
        <Link className="auth-back-link" href="/app">
          Retour à mon espace
        </Link>
      </section>
    </main>
  );
}
