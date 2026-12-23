import Link from "next/link";

export default function OfflinePage() {
  return (
    <main className="setup-shell">
      <section className="setup-panel">
        <div className="setup-copy">
          <p className="eyebrow">SMART BOUTIQUE</p>
          <h1 className="setup-title">Connexion <span>indisponible</span></h1>
          <p className="setup-description">
            Vous êtes hors connexion. Les ventes et les mouvements de stock ne
            peuvent pas être enregistrés sans connexion au serveur. Rétablissez
            votre connexion puis rechargez cette page.
          </p>
          <Link className="home-login-button" href="/">Réessayer</Link>
        </div>
        <aside className="setup-aside">
          <div><p className="aside-kicker">LA GRÂCE SHOP</p><h2>Vos données restent protégées.</h2></div>
          <p>Les pages privées et les opérations commerciales ne sont jamais conservées dans le cache hors ligne.</p>
        </aside>
      </section>
    </main>
  );
}
