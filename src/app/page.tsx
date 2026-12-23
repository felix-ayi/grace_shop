import {
  CircleCheck,
  Database,
  LockKeyhole,
  Phone,
  Store,
} from "lucide-react";
import Link from "next/link";

export default function Home() {
  return (
    <main className="setup-shell">
      <header className="brand-header">
        <div className="brand-lockup" aria-label="LA GRÂCE SHOP, SMART BOUTIQUE">
          <div className="brand-mark" aria-hidden="true">LG</div>
          <div>
            <p className="brand-name">LA GRÂCE SHOP</p>
            <p className="brand-product">SMART BOUTIQUE</p>
          </div>
        </div>
        <Link className="home-login-button" href="/login">
          <LockKeyhole size={17} aria-hidden="true" />
          Se connecter
        </Link>
      </header>

      <section className="setup-panel" aria-labelledby="setup-title">
        <div className="setup-copy">
          <p className="eyebrow">Gestion commerciale · Lomé, Togo</p>
          <h1 className="setup-title" id="setup-title">
            Votre boutique, <span>en toute clarté.</span>
          </h1>
          <p className="setup-description">
            SMART BOUTIQUE est l’espace de gestion de LA GRÂCE SHOP. La
            configuration est en cours ; aucun chiffre de vente ni stock fictif
            n’est affiché.
          </p>

          <div className="setup-status" role="status">
            <div className="status-icon" aria-hidden="true">
              <Store size={20} strokeWidth={1.8} />
            </div>
            <div>
              <h2>Votre espace de gestion sécurisé</h2>
              <p>
                Connectez-vous pour consulter les données réelles de la
                boutique. Aucun chiffre de démonstration n’est affiché.
              </p>
            </div>
          </div>
        </div>

        <aside className="setup-aside" aria-label="Principes de la plateforme">
          <div>
            <p className="aside-kicker">Pensé pour votre activité</p>
            <h2>Des opérations fiables, des chiffres qui viennent de la base.</h2>
            <ul className="foundation-list">
              <li className="foundation-item">
                <CircleCheck size={18} aria-hidden="true" />
                <span>Ventes et stock enregistrés de façon cohérente.</span>
              </li>
              <li className="foundation-item">
                <Database size={18} aria-hidden="true" />
                <span>Montants en FCFA, sans arrondis flottants.</span>
              </li>
              <li className="foundation-item">
                <LockKeyhole size={18} aria-hidden="true" />
                <span>Accès protégé par rôle côté serveur.</span>
              </li>
            </ul>
          </div>

          <div className="aside-contact">
            <p>Contacter LA GRÂCE SHOP</p>
            <a href="https://wa.me/22890623719">
              <Phone size={15} aria-hidden="true" /> +228 90 62 37 19
            </a>
          </div>
        </aside>
      </section>

      <footer className="page-footer">
        <span>LA GRÂCE SHOP · Lomé, Togo</span>
        <span>Fuseau horaire prévu : Africa/Lome · Devise : XOF</span>
      </footer>
    </main>
  );
}
