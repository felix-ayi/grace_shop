"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  Archive,
  Barcode,
  Boxes,
  CircleAlert,
  Grid2X2,
  List,
  PackagePlus,
  Pencil,
  Search,
  Settings2,
  Tags,
} from "lucide-react";
import type {
  CatalogCategory,
  CatalogProduct,
} from "@/server/services/catalog-service";
import { formatQuantity, formatXof } from "@/lib/format";
import Decimal from "decimal.js";

const UNIT_LABELS: Record<string, string> = {
  PIECE: "pièce",
  BOTTLE: "bouteille",
  CAN: "canette",
  CARTON: "carton",
  PACK: "pack",
  METER: "mètre",
  ROLL: "rouleau",
  LOT: "lot",
};

type InitialData = {
  products: CatalogProduct[];
  categories: CatalogCategory[];
  search: string;
  categoryFilter: string;
  stateFilter: "active" | "archived" | "low" | "out";
  sort: "recent" | "name" | "price" | "stock";
  view: "grid" | "list";
  canManage: boolean;
  canViewCost: boolean;
};

export default function CatalogClient(initial: InitialData) {
  const [search, setSearch] = useState(initial.search);
  const [toast, setToast] = useState("");
  const [formProduct, setFormProduct] = useState<CatalogProduct | "new" | null>(null);
  const [categoryForm, setCategoryForm] = useState<CatalogCategory | "new" | null>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      const url = new URL(window.location.href);
      if (search.trim()) url.searchParams.set("q", search.trim());
      else url.searchParams.delete("q");
      if (url.toString() !== window.location.href) window.location.assign(url);
    }, 200);
    return () => {
      if (searchTimer.current) clearTimeout(searchTimer.current);
    };
  }, [search]);

  function setFilter(name: "category" | "state" | "sort" | "view", value: string) {
    const url = new URL(window.location.href);
    if (value) url.searchParams.set(name, value);
    else url.searchParams.delete(name);
    window.location.assign(url);
  }

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 4000);
  }

  return (
    <div className="catalog-page">
      {toast ? (
        <p className="catalog-toast" role="status">
          {toast}
        </p>
      ) : null}

      <section className="catalog-heading" aria-labelledby="catalog-title">
        <div>
          <p className="eyebrow">Catalogue</p>
          <h1 id="catalog-title">Produits</h1>
          <p className="catalog-count">
            {initial.products.length} résultat{initial.products.length > 1 ? "s" : ""}
          </p>
        </div>
        {initial.canManage ? (
          <div className="catalog-actions">
            <button className="catalog-secondary-button" type="button" onClick={() => setCategoryForm("new")}>
              <Settings2 size={17} aria-hidden="true" />
              Catégories
            </button>
            <button className="catalog-primary-button" type="button" onClick={() => setFormProduct("new")}>
              <PackagePlus size={17} aria-hidden="true" />
              Nouveau produit
            </button>
          </div>
        ) : null}
      </section>

      <section className="catalog-toolbar" aria-label="Filtres du catalogue">
        <label className="catalog-search">
          <Search size={17} aria-hidden="true" />
          <span className="visually-hidden">Rechercher un produit</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Nom, référence ou code-barres"
          />
        </label>

        <div className="catalog-filter-row">
          <label>
            <span>Catégorie</span>
            <select
              value={initial.categoryFilter}
              onChange={(event) => setFilter("category", event.target.value)}
            >
              <option value="">Toutes</option>
              {initial.categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>État</span>
            <select
              value={initial.stateFilter}
              onChange={(event) => setFilter("state", event.target.value)}
            >
              <option value="active">Actifs</option>
              <option value="archived">Archivés</option>
              <option value="low">Stock faible</option>
              <option value="out">En rupture</option>
            </select>
          </label>
          <label>
            <span>Trier</span>
            <select
              value={initial.sort}
              onChange={(event) => setFilter("sort", event.target.value)}
            >
              <option value="recent">Récents</option>
              <option value="name">Nom</option>
              <option value="price">Prix</option>
              <option value="stock">Stock</option>
            </select>
          </label>
          <div className="catalog-view-toggle" aria-label="Mode d’affichage">
            <button
              type="button"
              className={initial.view === "grid" ? "is-active" : ""}
              aria-label="Affichage en grille"
              aria-pressed={initial.view === "grid"}
              onClick={() => setFilter("view", "grid")}
            >
              <Grid2X2 size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={initial.view === "list" ? "is-active" : ""}
              aria-label="Affichage en liste"
              aria-pressed={initial.view === "list"}
              onClick={() => setFilter("view", "list")}
            >
              <List size={17} aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {initial.products.length === 0 ? (
        <section className="catalog-empty" role="status">
          <Boxes size={28} aria-hidden="true" />
          <h2>Aucun produit trouvé</h2>
          <p>
            Modifiez les filtres ou ajoutez un produit à la boutique.
          </p>
          {initial.canManage ? (
            <button type="button" onClick={() => setFormProduct("new")}>
              <PackagePlus size={17} aria-hidden="true" />
              Ajouter un produit
            </button>
          ) : null}
        </section>
      ) : (
        <section
          className={initial.view === "grid" ? "catalog-grid" : "catalog-list"}
          aria-label="Liste des produits"
        >
          {initial.products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              canManage={initial.canManage}
              canViewCost={initial.canViewCost}
              onEdit={() => setFormProduct(product)}
              onArchive={async () => {
                await archiveProduct(product);
                showToast("Produit archivé.");
                window.location.reload();
              }}
            />
          ))}
        </section>
      )}

      {formProduct ? (
        <ProductDialog
          product={formProduct === "new" ? null : formProduct}
          categories={initial.categories.filter((category) => category.isActive)}
          onClose={() => setFormProduct(null)}
          onSaved={(message) => {
            setFormProduct(null);
            showToast(message);
            window.location.reload();
          }}
        />
      ) : null}
      {categoryForm ? (
        <CategoryDialog
          category={categoryForm === "new" ? null : categoryForm}
          onClose={() => setCategoryForm(null)}
          onSaved={(message) => {
            setCategoryForm(null);
            showToast(message);
            window.location.reload();
          }}
        />
      ) : null}
    </div>
  );
}

async function archiveProduct(product: CatalogProduct): Promise<void> {
  const response = await fetch(`/api/catalog/products/${product.id}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: product.name,
      reference: product.reference,
      barcode: product.barcode,
      description: product.description ?? "",
      imageUrl: product.imageUrl ?? "",
      purchasePrice: product.purchasePrice,
      salePrice: product.salePrice,
      alertThreshold: product.alertThreshold,
      unit: product.unit,
      categoryId: product.category.id,
      isActive: false,
    }),
  });
  if (!response.ok) {
    const body = await response.json();
    throw new Error(body.error ?? "Impossible d’archiver le produit.");
  }
}

function ProductCard({
  product,
  canManage,
  canViewCost,
  onEdit,
  onArchive,
}: {
  product: CatalogProduct;
  canManage: boolean;
  canViewCost: boolean;
  onEdit: () => void;
  onArchive: () => Promise<void>;
}) {
  const quantity = new Decimal(product.quantityOnHand);
  const threshold = new Decimal(product.alertThreshold);
  const status =
    quantity.lte(0)
      ? "rupture"
      : threshold.gt(0) && quantity.lte(threshold)
        ? "faible"
        : "stock";

  return (
    <article className={`catalog-card catalog-card-${status}`}>
      <div className="catalog-product-image">
        {product.imageUrl ? (
          // External or configurable object URLs are rendered only after server validation.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.imageUrl} alt="" loading="lazy" />
        ) : (
          <div
            className="catalog-product-placeholder"
            aria-hidden="true"
          >
            <Boxes size={26} />
            <span>{initials(product.name)}</span>
          </div>
        )}
      </div>
      <div className="catalog-product-copy">
        <div className="catalog-category-line">
          <span className="catalog-category-badge">
            <Tags size={12} aria-hidden="true" />
            {product.category.name}
          </span>
          {product.barcode ? (
            <span className="catalog-reference" title={product.barcode}>
              <Barcode size={12} aria-hidden="true" />
              {product.barcode}
            </span>
          ) : (
            <span className="catalog-reference">Réf. {product.reference}</span>
          )}
        </div>
        <h2>{product.name}</h2>
        <p className="catalog-description">
          {product.description || `Unité : ${UNIT_LABELS[product.unit] ?? product.unit}`}
        </p>
        <div className="catalog-product-bottom">
          <strong className="catalog-sale-price">{formatXof(new Decimal(product.salePrice))}</strong>
          <span className={`catalog-stock catalog-stock-${status}`}>
            {status === "rupture"
              ? "Rupture"
              : status === "faible"
                ? `Stock faible : ${formatQuantity(quantity)}`
                : `En stock · ${formatQuantity(quantity)}`}
          </span>
        </div>
        {canViewCost ? (
          <p className="catalog-cost">
            Achat {formatXof(new Decimal(product.purchasePrice))}
          </p>
        ) : null}
        {canManage ? (
          <div className="catalog-card-actions">
            <button type="button" onClick={onEdit}>
              <Pencil size={14} aria-hidden="true" />
              Modifier
            </button>
            {product.isActive ? (
              <button type="button" onClick={() => void onArchive()}>
                <Archive size={14} aria-hidden="true" />
                Archiver
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toLocaleUpperCase("fr-TG"))
    .join("");
}

function ProductDialog({
  product,
  categories,
  onClose,
  onSaved,
}: {
  product: CatalogProduct | null;
  categories: CatalogCategory[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const payload = {
      name: String(form.get("name") ?? ""),
      reference: String(form.get("reference") ?? ""),
      barcode: String(form.get("barcode") ?? ""),
      description: String(form.get("description") ?? ""),
      imageUrl: String(form.get("imageUrl") ?? ""),
      purchasePrice: String(form.get("purchasePrice") ?? "0"),
      salePrice: String(form.get("salePrice") ?? "0"),
      quantity: product ? undefined : String(form.get("quantity") ?? "0"),
      alertThreshold: String(form.get("alertThreshold") ?? "0"),
      unit: String(form.get("unit") ?? "PIECE"),
      categoryId: String(form.get("categoryId") ?? ""),
      isActive: String(form.get("isActive") ?? "on") === "on",
    };
    const response = await fetch(
      product ? `/api/catalog/products/${product.id}` : "/api/catalog/products",
      {
        method: product ? "PUT" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      },
    );
    const body = await response.json();
    if (!response.ok) {
      setError(body.error ?? "Enregistrement impossible.");
      setSaving(false);
      return;
    }
    onSaved(product ? "Produit modifié." : "Produit créé.");
  }

  return (
    <div className="catalog-dialog-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="catalog-dialog" role="dialog" aria-modal="true" aria-labelledby="product-dialog-title">
        <div className="catalog-dialog-heading">
          <div>
            <p className="eyebrow">Catalogue</p>
            <h2 id="product-dialog-title">{product ? "Modifier le produit" : "Nouveau produit"}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer">×</button>
        </div>
        {error ? <p className="catalog-form-error" role="alert"><CircleAlert size={16} />{error}</p> : null}
        <form className="catalog-form" onSubmit={submit}>
          <label className="catalog-form-wide">
            Nom
            <input name="name" defaultValue={product?.name ?? ""} required maxLength={180} />
          </label>
          <label>
            Référence
            <input name="reference" defaultValue={product?.reference ?? ""} required maxLength={80} />
          </label>
          <label>
            Code-barres
            <input name="barcode" defaultValue={product?.barcode ?? ""} maxLength={80} />
          </label>
          <label>
            Catégorie
            <select name="categoryId" defaultValue={product?.category.id ?? categories[0]?.id ?? ""} required>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
          </label>
          <label>
            Unité
            <select name="unit" defaultValue={product?.unit ?? "PIECE"}>
              {Object.entries(UNIT_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label>
            Prix d’achat (XOF)
            <input name="purchasePrice" type="text" inputMode="decimal" defaultValue={product?.purchasePrice ?? "0"} required />
          </label>
          <label>
            Prix de vente (XOF)
            <input name="salePrice" type="text" inputMode="decimal" defaultValue={product?.salePrice ?? "0"} required />
          </label>
          {!product ? (
            <label>
              Quantité initiale
              <input name="quantity" type="text" inputMode="decimal" defaultValue="0" required />
            </label>
          ) : null}
          <label>
            Seuil d’alerte
            <input name="alertThreshold" type="text" inputMode="decimal" defaultValue={product?.alertThreshold ?? "0"} required />
          </label>
          <label className="catalog-form-wide">
            URL de l’image
            <input name="imageUrl" type="url" defaultValue={product?.imageUrl ?? ""} maxLength={500} placeholder="https://" />
          </label>
          <label className="catalog-form-wide">
            Description
            <textarea name="description" defaultValue={product?.description ?? ""} maxLength={2000} rows={3} />
          </label>
          <label className="catalog-checkbox">
            <input type="checkbox" name="isActive" defaultChecked={product?.isActive !== false} />
            Produit actif
          </label>
          <div className="catalog-form-actions catalog-form-wide">
            <button type="button" className="catalog-secondary-button" onClick={onClose}>Annuler</button>
            <button type="submit" className="catalog-primary-button" disabled={saving}>
              {saving ? "Enregistrement…" : "Enregistrer"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function CategoryDialog({
  category,
  onClose,
  onSaved,
}: {
  category: CatalogCategory | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = {
      name: String(form.get("name") ?? ""),
      colorHex: String(form.get("colorHex") ?? ""),
      icon: String(form.get("icon") ?? ""),
      sortOrder: Number(form.get("sortOrder") ?? 0),
      isActive: String(form.get("isActive") ?? "on") === "on",
    };
    const response = await fetch(
      category ? `/api/catalog/categories/${category.id}` : "/api/catalog/categories",
      {
        method: category ? "PUT" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      },
    );
    const body = await response.json();
    if (!response.ok) {
      setError(body.error ?? "Impossible d’enregistrer la catégorie.");
      return;
    }
    onSaved(category ? "Catégorie modifiée." : "Catégorie créée.");
  }

  return (
    <div className="catalog-dialog-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="catalog-dialog catalog-category-dialog" role="dialog" aria-modal="true" aria-labelledby="category-dialog-title">
        <div className="catalog-dialog-heading">
          <div>
            <p className="eyebrow">Organisation</p>
            <h2 id="category-dialog-title">{category ? "Modifier la catégorie" : "Nouvelle catégorie"}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer">×</button>
        </div>
        {error ? <p className="catalog-form-error" role="alert"><CircleAlert size={16} />{error}</p> : null}
        <form className="catalog-form" onSubmit={submit}>
          <label>
            Nom
            <input name="name" defaultValue={category?.name ?? ""} required maxLength={100} />
          </label>
          <label>
            Couleur
            <input
              name="colorHex"
              type="color"
              {...(category?.colorHex ? { defaultValue: category.colorHex } : {})}
            />
          </label>
          <label>
            Ordre
            <input name="sortOrder" type="number" min="0" max="9999" defaultValue={category?.sortOrder ?? 0} />
          </label>
          <label>
            Icône
            <input name="icon" defaultValue={category?.icon ?? ""} maxLength={80} placeholder="Nom Lucide" />
          </label>
          <label className="catalog-checkbox">
            <input type="checkbox" name="isActive" defaultChecked={category?.isActive !== false} />
            Catégorie active
          </label>
          <div className="catalog-form-actions catalog-form-wide">
            <button type="button" className="catalog-secondary-button" onClick={onClose}>Annuler</button>
            <button type="submit" className="catalog-primary-button">Enregistrer</button>
          </div>
        </form>
      </section>
    </div>
  );
}
