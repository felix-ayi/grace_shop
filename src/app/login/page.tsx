import { CircleAlert, LockKeyhole } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

type LoginPageProps = {
  searchParams: Promise<{ error?: string; status?: string }>;
};

export default function LoginPage(props: LoginPageProps) {
  return (
    <main className="auth-shell">
      <Suspense
        fallback={
          <p className="auth-description" role="status">
            Chargement de la connexion sécurisée…
          </p>
        }
      >
        <LoginContent searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function LoginContent({ searchParams }: LoginPageProps) {
  const { error, status } = await searchParams;
  const showInvalidCredentials = error === "invalid";

  return (
    <section className="auth-card" aria-labelledby="login-title">
        <header className="auth-brand">
          <div className="brand-mark" aria-hidden="true">
            LG
          </div>
          <div>
            <p className="brand-name">LA GRÂCE SHOP</p>
            <p className="brand-product">SMART BOUTIQUE</p>
          </div>
        </header>

        <div className="auth-heading">
          <p className="eyebrow">Espace sécurisé</p>
          <h1 className="auth-title" id="login-title">
            Heureuse de vous revoir.
          </h1>
          <p className="auth-description">
            Connectez-vous avec l’identifiant remis par l’administratrice.
          </p>
        </div>

        {showInvalidCredentials ? (
          <p className="auth-error" id="login-error" role="alert">
            <CircleAlert size={18} aria-hidden="true" />
            Identifiant ou mot de passe incorrect, ou connexion temporairement
            limitée.
          </p>
        ) : null}

        {status === "logout" ? (
          <p className="auth-success" role="status">
            Votre session a été fermée.
          </p>
        ) : null}

        <form className="auth-form" action="/api/auth/login" method="post">
          <div className="auth-field">
            <label htmlFor="username">Identifiant</label>
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={80}
              required
              aria-describedby={showInvalidCredentials ? "login-error" : undefined}
            />
          </div>

          <div className="auth-field">
            <label htmlFor="password">Mot de passe</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              maxLength={128}
              required
              aria-describedby={showInvalidCredentials ? "login-error" : undefined}
            />
          </div>

          <button className="auth-submit" type="submit">
            <LockKeyhole size={17} aria-hidden="true" />
            Se connecter
          </button>
        </form>

        <p className="auth-footnote">
          Problème d’accès ? Contactez la personne qui administre votre compte.
        </p>
        <Link className="auth-back-link" href="/">
          Retour à l’accueil
        </Link>
    </section>
  );
}
