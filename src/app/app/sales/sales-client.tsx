"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Plus, Search, ShoppingCart, Trash2 } from "lucide-react";
import Decimal from "decimal.js";
import { formatQuantity, formatXof } from "@/lib/format";
import {
  createOfflineSaleDraft,
  listOfflineSales,
  removeOfflineSale,
  saveOfflineSale,
  shouldRetryOfflineSale,
  updateOfflineSale,
  type OfflineSaleDraft,
  type OfflineSalePayload,
} from "@/lib/offline-sales";

type Product = {
  id: string; name: string; reference: string; barcode: string | null;
  salePrice: string; quantityOnHand: string; unit: string; category: string;
};
type Sale = {
  id: string; receiptNumber: string; createdAt: Date | string; cashier: string;
  total: string; status: string; payments: { method: string; amount: string }[];
  items: { name: string; quantity: string; total: string }[];
};
type CartLine = { product: Product; quantity: string };
type PaymentLine = { method: "CASH" | "TMONEY" | "FLOOZ"; amount: string; cashReceived: string };
type Props = { products: Product[]; sales: Sale[]; cashOpen: boolean; canDiscount: boolean; userId: string };

const methodLabels: Record<string, string> = { CASH: "Espèces", TMONEY: "TMoney", FLOOZ: "Flooz" };
const unitLabels: Record<string, string> = { PIECE: "pièce", BOTTLE: "bouteille", CAN: "canette", CARTON: "carton", PACK: "pack", METER: "mètre", ROLL: "rouleau", LOT: "lot" };

export default function SalesClient({ products, sales, cashOpen, canDiscount, userId }: Props) {
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [discount, setDiscount] = useState("0");
  const [payments, setPayments] = useState<PaymentLine[]>([{ method: "CASH", amount: "0", cashReceived: "0" }]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [completed, setCompleted] = useState<{ saleId: string; receiptNumber: string | null; total: string } | null>(null);
  const [offlineDrafts, setOfflineDrafts] = useState<OfflineSaleDraft[]>([]);
  const [online, setOnline] = useState(() => typeof navigator === "undefined" ? true : navigator.onLine);
  const [syncing, setSyncing] = useState(false);
  const [offlineMessage, setOfflineMessage] = useState("");
  const syncingRef = useRef(false);

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("fr");
    return products.filter((p) => !needle || [p.name, p.reference, p.barcode ?? "", p.category].some((v) => v.toLocaleLowerCase("fr").includes(needle)));
  }, [products, query]);

  const subtotal = cart.reduce((sum, line) => sum.plus(new Decimal(line.product.salePrice).mul((line.quantity || "0").replace(",", ".")).toDecimalPlaces(0, Decimal.ROUND_HALF_UP)), new Decimal(0));
  const discountAmount = new Decimal(/^\d+$/.test(discount) ? discount : "0");
  const total = Decimal.max(subtotal.minus(discountAmount), 0);

  const refreshOfflineDrafts = useCallback(async () => {
    try {
      setOfflineDrafts(await listOfflineSales(userId));
    } catch {
      setOfflineMessage("Le stockage local n’est pas disponible. Ne fermez pas cette page avant le retour du réseau.");
    }
  }, [userId]);

  const syncPendingSales = useCallback(async () => {
    if (!navigator.onLine || syncingRef.current) return;
    syncingRef.current = true;
    setOnline(true);
    setSyncing(true);
    let synced = 0;
    try {
      const drafts = await listOfflineSales(userId);
      for (const draft of drafts) {
        if (draft.status === "blocked") continue;
        let response: Response;
        try {
          response = await fetch("/api/sales", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(draft.payload),
          });
        } catch {
          setOnline(false);
          setOfflineMessage("La connexion au serveur est instable. Les ventes restantes sont conservées localement.");
          break;
        }
        const result = await response.json().catch(() => ({})) as { error?: string };
        if (response.ok) {
          await removeOfflineSale(draft.id);
          synced += 1;
          continue;
        }
        const message = result.error || "La vente doit être vérifiée avant synchronisation.";
        if (shouldRetryOfflineSale(response.status)) {
          await updateOfflineSale(draft.id, { status: "pending", error: message });
          break;
        }
        await updateOfflineSale(draft.id, { status: "blocked", error: message });
      }
      await refreshOfflineDrafts();
      if (synced > 0) setOfflineMessage(synced + (synced > 1 ? " ventes synchronisées." : " vente synchronisée."));
    } catch {
      setOfflineMessage("Synchronisation interrompue. Vos ventes en attente restent conservées sur cet appareil.");
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }, [refreshOfflineDrafts, userId]);

  useEffect(() => {
    const updateConnection = () => {
      setOnline(navigator.onLine);
      if (navigator.onLine) void syncPendingSales();
    };
    // Defer initial IndexedDB reads/synchronization until after the effect commits.
    const refreshTimer = window.setTimeout(() => {
      void refreshOfflineDrafts();
      if (navigator.onLine) void syncPendingSales();
    }, 0);
    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);
    return () => {
      window.clearTimeout(refreshTimer);
      window.removeEventListener("online", updateConnection);
      window.removeEventListener("offline", updateConnection);
    };
  }, [refreshOfflineDrafts, syncPendingSales]);

  async function queueSale(payload: OfflineSalePayload) {
    const draft = createOfflineSaleDraft({
      userId,
      payload,
      total: total.toFixed(0),
      summary: cart.map((line) => line.product.name),
    });
    await saveOfflineSale(draft);
    await refreshOfflineDrafts();
    setCart([]);
    setDiscount("0");
    setNote("");
    setPayments([{ method: "CASH", amount: "0", cashReceived: "0" }]);
    setCompleted(null);
    setOfflineMessage("Vente conservée sur cet appareil. Elle n’est pas encore officielle et attend la validation du serveur.");
  }

  function addProduct(product: Product) {
    setCart((current) => {
      const existing = current.find((line) => line.product.id === product.id);
      if (existing) return current.map((line) => line.product.id === product.id
        ? { ...line, quantity: String(new Decimal(/^\d+(?:[.,]\d{1,3})?$/.test(line.quantity) ? line.quantity.replace(",", ".") : "0").plus(1)) } : line);
      return [...current, { product, quantity: "1" }];
    });
  }

  function updateQuantity(id: string, value: string) {
    setCart((current) => current.map((line) => line.product.id === id ? { ...line, quantity: value } : line));
  }

  function updatePayment(index: number, patch: Partial<PaymentLine>) {
    setPayments((current) => current.map((line, i) => i === index ? { ...line, ...patch } : line));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload: OfflineSalePayload = {
        idempotencyKey: crypto.randomUUID(),
        items: cart.map((line) => ({ productId: line.product.id, quantity: line.quantity })),
        discountAmount: discount || "0",
        note,
        payments: payments.map((line) => ({
          method: line.method,
          amount: payments.length === 1 ? total.toFixed(0) : line.amount,
          ...(line.method === "CASH" ? { cashReceived: line.cashReceived && line.cashReceived !== "0" ? line.cashReceived : (payments.length === 1 ? total.toFixed(0) : line.amount) } : {}),
        })),
      };
      if (!navigator.onLine) {
        await queueSale(payload);
        return;
      }
      let response: Response;
      try {
        response = await fetch("/api/sales", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } catch (networkError) {
        if (networkError instanceof TypeError) {
          setOnline(false);
          await queueSale(payload);
          return;
        }
        throw networkError;
      }
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "La vente n’a pas pu être enregistrée.");
      setCompleted(result);
      setCart([]);
      setDiscount("0");
      setNote("");
      setPayments([{ method: "CASH", amount: "0", cashReceived: "0" }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Une erreur est survenue.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sales-page">
      <section className="catalog-heading">
        <div><p className="eyebrow">Point de vente</p><h1>Caisse</h1><p className="catalog-count">Sélectionnez les articles, encaissez et imprimez le reçu.</p></div>
      </section>
      <section className={online ? "sales-offline-panel sales-offline-online" : "sales-offline-panel sales-offline-disconnected"} role="status">
        <div><strong>{online ? "Connexion rétablie" : "Mode hors connexion"}</strong><span>{online ? "Les nouvelles ventes sont envoyées au serveur." : "Les ventes saisies dans cette caisse sont conservées sur cet appareil jusqu’au retour du réseau."}</span></div>
        {offlineDrafts.length > 0 ? <span className="sales-offline-count">{offlineDrafts.length} en attente</span> : null}
      </section>
      {offlineMessage ? <p className="sales-offline-feedback" role="status">{offlineMessage}</p> : null}
      {offlineDrafts.length > 0 ? <section className="sales-offline-queue stock-table-panel">
        <div className="sales-panel-title"><div><p className="eyebrow">Stockage local</p><h2>Ventes à synchroniser</h2></div><span>{offlineDrafts.length} brouillon(s)</span></div>
        {offlineDrafts.map((draft) => <div className="sales-offline-draft" key={draft.id}>
          <div><strong>{formatXof(draft.total)}</strong><span>{draft.itemCount} article(s) · {new Intl.DateTimeFormat("fr-TG", { dateStyle: "short", timeStyle: "short" }).format(new Date(draft.createdAt))}</span>
          <small>{draft.summary.join(", ")}</small>
          {draft.error ? <small className="sales-offline-error">{draft.error}</small> : null}</div>
          <div className="sales-offline-draft-actions">
            <span className={draft.status === "blocked" ? "sales-offline-state sales-offline-state-blocked" : "sales-offline-state"}>{draft.status === "blocked" ? "À vérifier" : "En attente"}</span>
            {draft.status === "blocked" ? <>
              <button type="button" className="catalog-secondary-button" disabled={syncing} onClick={async () => { await updateOfflineSale(draft.id, { status: "pending", error: undefined }); await refreshOfflineDrafts(); await syncPendingSales(); }}>Retenter</button>
              <button type="button" className="catalog-secondary-button" onClick={async () => { await removeOfflineSale(draft.id); await refreshOfflineDrafts(); }}>Supprimer</button>
            </> : null}
          </div>
        </div>)}
        <div className="sales-offline-actions">
          <button type="button" className="catalog-primary-button" disabled={syncing || offlineDrafts.every((draft) => draft.status === "blocked")} onClick={() => void syncPendingSales()}>{syncing ? "Synchronisation…" : "Synchroniser maintenant"}</button>
        </div>
        <p className="sales-security-note">Aucun reçu officiel ni mouvement de stock n’est créé avant l’acceptation par le serveur. La date officielle est celle de cette validation. Les ventes refusées restent visibles pour correction.</p>
      </section> : null}
            {!cashOpen ? <section className="sales-cash-warning" role="status"><strong>Aucune session de caisse ouverte.</strong><span>Ouvrez une session avant de pouvoir encaisser une vente.</span><a href="/app/cash">Ouvrir la caisse</a></section> : null}
      {completed ? <section className="sales-success" role="status">
        <div><strong>Vente enregistrée avec succès</strong><span>Reçu n° {completed.receiptNumber ?? "—"} · {formatXof(completed.total)}</span></div>
        <a className="catalog-primary-button" href={`/app/sales/receipt/${completed.saleId}`}>Afficher et imprimer le reçu</a>
        <button type="button" className="catalog-secondary-button" onClick={() => window.location.reload()}>Nouvelle vente</button>
      </section> : null}
      <div className="sales-layout">
        <section className="sales-products stock-table-panel">
          <div className="sales-panel-title"><div><p className="eyebrow">Catalogue disponible</p><h2>Choisir des produits</h2></div><span>{filtered.length} articles</span></div>
          <label className="sales-search"><Search size={17}/><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher par nom, référence, code-barres…"/></label>
          <div className="sales-product-grid">
            {filtered.map((product) => <button type="button" className="sales-product-card" key={product.id} onClick={() => addProduct(product)}>
              <span className="sales-product-category">{product.category}</span><strong>{product.name}</strong><small>{product.reference}</small><b>{formatXof(product.salePrice)}</b><span className="sales-product-stock">{formatQuantity(product.quantityOnHand)} {unitLabels[product.unit] ?? product.unit.toLowerCase()} disponibles</span>
            </button>)}
            {filtered.length === 0 ? <p className="sales-empty">Aucun produit correspondant.</p> : null}
          </div>
        </section>
        <form className="sales-cart stock-table-panel" onSubmit={submit}>
          <div className="sales-panel-title"><div><p className="eyebrow">Encaissement</p><h2>Panier</h2></div><span>{cart.length} ligne(s)</span></div>
          <div className="sales-cart-lines">
            {cart.map((line) => <div className="sales-cart-line" key={line.product.id}>
              <div className="sales-cart-line-name"><strong>{line.product.name}</strong><small>{formatXof(line.product.salePrice)} / {unitLabels[line.product.unit] ?? line.product.unit.toLowerCase()}</small></div>
              <input aria-label={`Quantité de ${line.product.name}`} inputMode="decimal" value={line.quantity} onChange={(e) => updateQuantity(line.product.id, e.target.value)} required/>
              <strong>{formatXof(new Decimal(line.product.salePrice).mul(/^\d+(?:\.\d{1,3})?$/.test(line.quantity.replace(",", ".")) ? line.quantity.replace(",", ".") : "0").toDecimalPlaces(0, Decimal.ROUND_HALF_UP))}</strong>
              <button type="button" aria-label={`Retirer ${line.product.name}`} onClick={() => setCart((current) => current.filter((x) => x.product.id !== line.product.id))}><Trash2 size={16}/></button>
            </div>)}
            {cart.length === 0 ? <div className="sales-empty-cart"><ShoppingCart size={26}/><span>Le panier est vide</span><small>Ajoutez des produits pour commencer.</small></div> : null}
          </div>
          <div className="sales-totals"><div><span>Sous-total</span><strong>{formatXof(subtotal)}</strong></div>
            <label><span>Remise (FCFA)</span><input inputMode="numeric" value={discount} onChange={(e) => { setDiscount(e.target.value); }} disabled={!canDiscount}/></label>
            <div className="sales-grand-total"><span>Total à payer</span><strong>{formatXof(total)}</strong></div>
          </div>
          <div className="sales-payment-section">
            <div className="sales-panel-title"><h3>Paiement</h3><button type="button" className="sales-add-payment" disabled={payments.length >= 3} onClick={() => setPayments((current) => current.length === 1
              ? [{ ...current[0], amount: total.toFixed(0), cashReceived: current[0].method === "CASH" && current[0].cashReceived === "0" ? total.toFixed(0) : current[0].cashReceived }, { method: "TMONEY", amount: "0", cashReceived: "0" }]
              : [...current, { method: "TMONEY", amount: "0", cashReceived: "0" }])}><Plus size={15}/> Paiement mixte</button></div>
            {payments.map((line, index) => <div className="sales-payment-row" key={index}>
              <label><span>Moyen</span><select value={line.method} onChange={(e) => updatePayment(index, { method: e.target.value as PaymentLine["method"], cashReceived: "0" })}><option value="CASH">Espèces</option><option value="TMONEY">TMoney</option><option value="FLOOZ">Flooz</option></select></label>
              <label><span>{payments.length === 1 ? "Montant total" : "Montant affecté"}</span>{payments.length === 1 ? <strong>{formatXof(total)}</strong> : <input inputMode="numeric" value={line.amount} onChange={(e) => updatePayment(index, { amount: e.target.value })}/>}</label>
              {line.method === "CASH" ? <label><span>Espèces reçues</span><input inputMode="numeric" value={line.cashReceived === "0" ? (payments.length === 1 ? total.toFixed(0) : line.amount) : line.cashReceived} onChange={(e) => updatePayment(index, { cashReceived: e.target.value })}/></label> : null}
              {payments.length > 1 ? <button type="button" aria-label="Supprimer ce paiement" onClick={() => setPayments((current) => current.filter((_, i) => i !== index))}><Trash2 size={16}/></button> : null}
            </div>)}
            <label className="sales-note"><span>Note (facultative)</span><input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Remarque sur la vente"/></label>
          </div>
          {error ? <p className="sales-error" role="alert">{error}</p> : null}
          <button className="catalog-primary-button sales-submit" type="submit" disabled={busy || !cashOpen || cart.length === 0 || !total.gt(0)}>{busy ? "Enregistrement…" : online ? "Valider et encaisser" : "Enregistrer hors connexion"}</button>
          <p className="sales-security-note">La vente et la sortie de stock sont enregistrées dans une même transaction.</p>
        </form>
      </div>
      <section className="stock-table-panel sales-history">
        <div className="sales-panel-title"><div><p className="eyebrow">Activité récente</p><h2>Dernières ventes</h2></div><span>{sales.length} transactions</span></div>
        <div className="stock-table-scroll"><table className="stock-table"><thead><tr><th>Reçu</th><th>Date</th><th>Caissier</th><th>Articles</th><th>Paiement</th><th>Total</th><th></th></tr></thead><tbody>
          {sales.map((sale) => <tr key={sale.id}><td>#{sale.receiptNumber}</td><td>{new Intl.DateTimeFormat("fr-TG", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Lome" }).format(new Date(sale.createdAt))}</td><td>{sale.cashier}</td><td>{sale.items.reduce((n, item) => n + Number(item.quantity), 0)}</td><td>{[...new Set(sale.payments.map((p) => methodLabels[p.method] ?? p.method))].join(" + ")}</td><td><strong>{formatXof(sale.total)}</strong></td><td><a href={`/app/sales/receipt/${sale.id}`}>Reçu</a></td></tr>)}
          {sales.length === 0 ? <tr><td colSpan={7}>Aucune vente enregistrée.</td></tr> : null}
        </tbody></table></div>
      </section>
    </div>
  );
}
