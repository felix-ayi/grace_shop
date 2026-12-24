import Link from "next/link";

export default function OfflinePage() {
  return (
    <main className="setup-shell">
      <section className="setup-panel">
        <div className="setup-copy">
          <p className="eyebrow">SMART BOUTIQUE</p>
          <h1 className="setup-title">Connexion <span>indisponible</span></h1>
          <p className="setup-description">
            Vous êtes hors connexion. Si vous avez déjà saisi une vente dans la caisse
            ouverte, elle reste conservée sur cet appareil et attend le retour du réseau.
            Les autres opérations nécessitent une connexion active. Ne videz pas
            les données du navigateur avant la synchronisation.
          </p>
          <Link className="home-login-button" href="/">Réessayer</Link>
        </div>
        <aside className="setup-aside">
          <div><p className="aside-kicker">LA GRÂCE SHOP</p><h2>Vos données restent protégées.</h2></div>
          <p>Les pages privées ne sont pas mises en cache. Les brouillons de vente sont conservés séparément dans le stockage local du navigateur et restent en attente de validation du serveur.</p>
        </aside>
      </section>
    </main>
  );
}
