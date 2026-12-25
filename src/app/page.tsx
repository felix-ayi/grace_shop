import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Boxes,
  ChartNoAxesCombined,
  Clock3,
  CreditCard,
  LockKeyhole,
  MessageCircle,
  PackageCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Wallet,
} from "lucide-react";
import Link from "next/link";

const highlights = [
  { icon: ShoppingBag, title: "Ventes simplifiées", text: "Enregistrez vos ventes et encaissez en quelques gestes." },
  { icon: Boxes, title: "Stock maîtrisé", text: "Suivez les entrées, les sorties et les alertes de stock." },
  { icon: Wallet, title: "Caisse claire", text: "Retrouvez vos encaissements et vos dépenses au même endroit." },
  { icon: ChartNoAxesCombined, title: "Activité en vue", text: "Consultez les rapports pour mieux piloter votre boutique." },
];

export default function Home() {
  return (
    <main className="landing-page">
      <header className="landing-header">
        <Link className="landing-brand" href="/" aria-label="LA GRÂCE SHOP, accueil">
          <span className="landing-brand-mark">LG</span>
          <span className="landing-brand-copy"><strong>LA GRÂCE SHOP</strong><small>SMART BOUTIQUE</small></span>
        </Link>
        <nav className="landing-nav" aria-label="Navigation principale">
          <a href="#avantages">Avantages</a><a href="#univers">Notre univers</a><a href="#contact">Contact</a>
        </nav>
        <Link className="landing-login" href="/login"><LockKeyhole size={16} />Se connecter<ArrowUpRight size={15} /></Link>
      </header>

      <section className="landing-hero">
        <div className="landing-hero-copy">
          <div className="landing-pill"><Sparkles size={14} /> La gestion de boutique, autrement</div>
          <p className="landing-eyebrow">VOTRE COMMERCE. VOTRE RYTHME. VOTRE RÉUSSITE.</p>
          <h1>Faites grandir votre boutique <em>en toute simplicité.</em></h1>
          <p className="landing-lead">Avec SMART BOUTIQUE, gérez vos ventes, votre stock et votre caisse depuis un espace unique, pensé pour le quotidien de LA GRÂCE SHOP.</p>
          <div className="landing-actions">
            <Link className="landing-primary" href="/login">Accéder à mon espace <ArrowRight size={18} /></Link>
            <a className="landing-secondary" href="#avantages">Découvrir la plateforme</a>
          </div>
          <div className="landing-trust"><span><BadgeCheck size={17} /> Données centralisées</span><span><LockKeyhole size={16} /> Accès sécurisé</span></div>
        </div>
        <div className="landing-hero-visual" role="img" aria-label="Présentation animée des boissons, parfums et produits divers de LA GRÂCE SHOP">
          <div className="hero-slideshow" aria-hidden="true">
            <span className="hero-slide hero-slide-shop" />
            <span className="hero-slide hero-slide-beverages" />
            <span className="hero-slide hero-slide-perfumes" />
          </div>
          <div className="hero-image-overlay" />
          <div className="hero-floating-card hero-card-top"><span className="hero-card-icon"><PackageCheck size={18} /></span><span><strong>Stock organisé</strong><small>Gardez le contrôle</small></span></div>
          <div className="hero-floating-card hero-card-bottom"><span className="hero-card-icon"><CreditCard size={18} /></span><span><strong>Ventes & encaissements</strong><small>Tout au même endroit</small></span></div>
          <div className="hero-image-caption"><span /> L&apos;exigence du commerce au quotidien</div>
        </div>
        <div className="hero-decoration hero-decoration-one" /><div className="hero-decoration hero-decoration-two" />
      </section>

      <section className="landing-feature-strip" id="avantages">
        <div className="landing-section-heading">
          <p className="landing-eyebrow">UN OUTIL QUI VOUS ACCOMPAGNE</p>
          <h2>Tout ce qu’il faut pour gérer <em>avec confiance.</em></h2>
          <p>Les fonctions essentielles de votre activité réunies dans une interface claire.</p>
        </div>
        <div className="landing-feature-grid">
          {highlights.map(({ icon: Icon, title, text }, index) => (
            <article className="landing-feature-card" key={title} style={{ animationDelay: `${index * 100}ms` }}>
              <span className="feature-icon"><Icon size={22} /></span><h3>{title}</h3><p>{text}</p><span className="feature-number">0{index + 1}</span>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-universe" id="univers">
        <div className="universe-copy">
          <p className="landing-eyebrow">L&apos;ESPRIT LA GRÂCE SHOP</p>
          <h2>Une boutique accueillante. Une gestion <em>bien pensée.</em></h2>
          <p>Chaque journée compte. SMART BOUTIQUE vous aide à garder une vue d&apos;ensemble sur les opérations, sans compliquer votre travail.</p>
          <Link className="landing-text-link" href="/login">Entrer dans mon espace <ArrowRight size={17} /></Link>
        </div>
        <div className="landing-category-grid">
          <div className="category-photo category-photo-large" role="img" aria-label="Rayon de boissons et bouteilles présentées dans une boutique" />
          <div className="category-photo category-photo-small" role="img" aria-label="Parfums et produits cosmétiques présentés en boutique" />
          <div className="category-note"><Store size={20} /><span><strong>LA GRÂCE SHOP</strong><small>Votre commerce, au cœur de Lomé</small></span></div>
        </div>
      </section>

      <section className="landing-cta" id="contact">
        <div className="cta-orb" />
        <div className="cta-content">
          <p className="landing-eyebrow">PRÊT À COMMENCER ?</p>
          <h2>Votre boutique mérite une gestion à la hauteur de vos ambitions.</h2>
          <p>Retrouvez votre espace de travail sécurisé et prenez les commandes de votre activité.</p>
          <Link className="landing-primary landing-primary-light" href="/login">Se connecter maintenant <ArrowRight size={18} /></Link>
        </div>
        <div className="cta-side-mark"><Clock3 size={30} /><span>Simple au quotidien.<br />Utile à chaque vente.</span></div>
      </section>

      <footer className="landing-footer">
        <Link className="landing-brand" href="/"><span className="landing-brand-mark">LG</span><span className="landing-brand-copy"><strong>LA GRÂCE SHOP</strong><small>SMART BOUTIQUE</small></span></Link>
        <p>© 2026 LA GRÂCE SHOP · Lomé, Togo</p>
        <a className="landing-whatsapp" href="https://wa.me/22890742981" target="_blank" rel="noreferrer"><MessageCircle size={17} /> +228 90 74 29 81</a>
      </footer>
    </main>
  );
}
