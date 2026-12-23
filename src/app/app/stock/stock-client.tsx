"use client";

import { useState, type FormEvent } from "react";
import { ArrowUpDown, PackagePlus } from "lucide-react";
import { formatQuantity } from "@/lib/format";

type StockData = {
  products: Array<{
    id: string; name: string; reference: string; unit: string;
    category: { name: string }; quantityOnHand: string; alertThreshold: string;
    stockState: "out" | "low" | "ok"; purchasePrice?: string;
  }>;
  movements: Array<{
    id: string; productName: string; reference: string; unit: string;
    type: string; quantity: string; stockBefore: string; stockAfter: string;
    reason: string | null; occurredAt: Date | string; createdBy: string;
    unitCost?: string | null;
  }>;
};
type Props = { initial: StockData; canManage: boolean };

const movementLabels: Record<string, string> = {
  RECEIPT: "Entrée", SALE: "Vente", RETURN: "Retour", LOSS: "Perte",
  DAMAGED: "Produit endommagé", ADJUSTMENT: "Ajustement",
};

export default function StockClient({ initial, canManage }: Props) {
  const [mode, setMode] = useState<"receipt" | "adjustment">("receipt");
  const [productId, setProductId] = useState(initial.products[0]?.id ?? "");
  const [quantity, setQuantity] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [reason, setReason] = useState("");
  const [movementType, setMovementType] = useState<"LOSS" | "DAMAGED" | "ADJUSTMENT">("ADJUSTMENT");
  const [direction, setDirection] = useState<"INCREASE" | "DECREASE">("DECREASE");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const body = mode === "receipt"
      ? { reason, items: [{ productId, quantity, ...(unitCost ? { unitCost } : {}) }] }
      : { productId, quantity, type: movementType, direction, reason };
    try {
      const response = await fetch("/api/stock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Opération impossible.");
      setMessage("Opération enregistrée. Actualisation du stock…");
      window.location.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Une erreur est survenue.");
    } finally {
      setBusy(false);
    }
  }

  const lowCount = initial.products.filter((p) => p.stockState === "low").length;
  const outCount = initial.products.filter((p) => p.stockState === "out").length;

  return (
    <div className="stock-page">
      <section className="catalog-heading">
        <div><p className="eyebrow">Gestion des inventaires</p><h1>Stock</h1><p className="catalog-count">Suivi des quantités et traçabilité des mouvements</p></div>
      </section>
      <section className="stock-kpis" aria-label="État du stock">
        <article><span>Références suivies</span><strong>{initial.products.length}</strong></article>
        <article><span>Stock faible</span><strong>{lowCount}</strong></article>
        <article><span>Ruptures</span><strong>{outCount}</strong></article>
      </section>
      {canManage ? (
        <section className="stock-operation-panel">
          <div className="stock-panel-heading"><div><p className="eyebrow">Opérations</p><h2>Mettre à jour le stock</h2></div>
            <div className="stock-mode-switch"><button type="button" aria-pressed={mode === "receipt"} onClick={() => setMode("receipt")}><PackagePlus size={16}/>Entrée</button><button type="button" aria-pressed={mode === "adjustment"} onClick={() => setMode("adjustment")}><ArrowUpDown size={16}/>Ajustement</button></div>
          </div>
          <form className="stock-form" onSubmit={submit}>
            <label>Produit<select required value={productId} onChange={(e) => setProductId(e.target.value)}>{initial.products.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.reference}</option>)}</select></label>
            <label>Quantité<input required inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="Ex. 12" /></label>
            {mode === "receipt" ? <label>Coût unitaire (FCFA)<input inputMode="numeric" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} placeholder="Coût d’achat unitaire" /></label> : <>
              <label>Nature<select value={movementType} onChange={(e) => setMovementType(e.target.value as typeof movementType)}><option value="ADJUSTMENT">Correction d’inventaire</option><option value="LOSS">Perte</option><option value="DAMAGED">Produit endommagé</option></select></label>
              <label>Sens<select value={direction} onChange={(e) => setDirection(e.target.value as typeof direction)}><option value="DECREASE">Retirer du stock</option><option value="INCREASE">Ajouter au stock</option></select></label>
            </>}
            <label className="stock-reason">Motif{mode === "adjustment" ? " (obligatoire)" : " (facultatif)"}<input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Précisez l’opération" required={mode === "adjustment"} /></label>
            <button className="catalog-primary-button" type="submit" disabled={busy || !productId}>{busy ? "Enregistrement…" : mode === "receipt" ? "Enregistrer l’entrée" : "Valider l’ajustement"}</button>
          </form>
          {message ? <p className="stock-feedback" role="status">{message}</p> : null}
        </section>
      ) : null}
      <section className="stock-table-panel">
        <div className="stock-panel-heading"><div><p className="eyebrow">Disponibilité</p><h2>État des produits</h2></div><span>{initial.products.length} références</span></div>
        <div className="stock-table-scroll"><table className="stock-table"><thead><tr><th>Produit</th><th>Catégorie</th><th>Quantité</th><th>Seuil d’alerte</th><th>État</th></tr></thead><tbody>
          {initial.products.map((p) => <tr key={p.id}><td><strong>{p.name}</strong><small>{p.reference}</small></td><td>{p.category.name}</td><td>{formatQuantity(p.quantityOnHand)} <small>{p.unit.toLowerCase()}</small></td><td>{formatQuantity(p.alertThreshold)}</td><td><span className={`stock-state stock-state-${p.stockState}`}>{p.stockState === "out" ? "Rupture" : p.stockState === "low" ? "Stock faible" : "Disponible"}</span></td></tr>)}
          {initial.products.length === 0 ? <tr><td colSpan={5}>Aucun produit actif dans le catalogue.</td></tr> : null}
        </tbody></table></div>
      </section>
      <section className="stock-table-panel">
        <div className="stock-panel-heading"><div><p className="eyebrow">Historique</p><h2>Derniers mouvements</h2></div><span>30 dernières opérations</span></div>
        <div className="stock-table-scroll"><table className="stock-table"><thead><tr><th>Date</th><th>Produit</th><th>Type</th><th>Variation</th><th>Après opération</th><th>Opérateur</th></tr></thead><tbody>
          {initial.movements.map((m) => <tr key={m.id}><td>{new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Lome" }).format(new Date(m.occurredAt))}</td><td><strong>{m.productName}</strong><small>{m.reference}</small></td><td>{movementLabels[m.type] ?? m.type}</td><td>{["SALE","LOSS","DAMAGED"].includes(m.type) || (m.type === "ADJUSTMENT" && Number(m.stockAfter) < Number(m.stockBefore)) ? "−" : "+"}{formatQuantity(m.quantity)} {m.unit.toLowerCase()}</td><td>{formatQuantity(m.stockAfter)}</td><td>{m.createdBy}</td></tr>)}
          {initial.movements.length === 0 ? <tr><td colSpan={6}>Aucun mouvement enregistré.</td></tr> : null}
        </tbody></table></div>
      </section>
    </div>
  );
}
