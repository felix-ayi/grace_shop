import { notFound, redirect } from "next/navigation";
import Decimal from "decimal.js";
import { Suspense } from "react";
import { getCurrentUser } from "@/server/auth/session";
import { hasPermission } from "@/server/auth/permission-catalog";
import { getSaleReceipt } from "@/server/services/sales-service";
import { formatQuantity, formatXof } from "@/lib/format";
import PrintButton from "./print-button";
import ShareReceiptButton from "./share-receipt-button";

type Props = { params: Promise<{ saleId: string }> };

export default function ReceiptPage({ params }: Props) {
  return <Suspense fallback={<main className="receipt-page">Chargement du reçu…</main>}><ReceiptContent params={params} /></Suspense>;
}

async function ReceiptContent({ params }: Props) {
  const actor = await getCurrentUser();
  if (!actor) redirect("/login");
  const canReadAll = hasPermission(actor.permissions, "sales:read:all");
  if (!canReadAll && !hasPermission(actor.permissions, "sales:read:own")) notFound();
  const { saleId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(saleId)) notFound();
  const receipt = await getSaleReceipt(saleId, canReadAll ? undefined : actor.id);
  if (!receipt?.receipt) notFound();

  return (
    <main className="receipt-page">
      <div className="receipt-toolbar"><a href="/app/sales">← Retour à la caisse</a><div><ShareReceiptButton shopName={receipt.receipt.shopName} receiptNumber={receipt.receipt.number.toString()} total={receipt.total}/><PrintButton /></div></div>
      <article className="receipt-paper">
        <header className="receipt-header">
          <h1>{receipt.receipt.shopName}</h1>
          {receipt.receipt.shopAddress ? <p>{receipt.receipt.shopAddress}</p> : null}
          <p>{receipt.receipt.shopPhone}</p>
          <div className="receipt-rule" />
          <strong>REÇU DE VENTE</strong>
          <p>N° {receipt.receipt.number}</p>
          <p>{new Intl.DateTimeFormat("fr-TG", { dateStyle: "long", timeStyle: "short", timeZone: "Africa/Lome" }).format(new Date(receipt.receipt.issuedAt))}</p>
          <p>Caissier : {receipt.cashier}</p>
        </header>
        <div className="receipt-rule" />
        <table className="receipt-items"><thead><tr><th>Article</th><th>Qté</th><th>Total</th></tr></thead><tbody>
          {receipt.items.map((item, index) => <tr key={index}><td><strong>{item.name}</strong><small>{item.reference} · {formatXof(item.unitPrice)} / unité</small></td><td>{formatQuantity(item.quantity)}</td><td>{formatXof(item.lineTotal)}</td></tr>)}
        </tbody></table>
        <div className="receipt-rule" />
        <div className="receipt-total-row"><span>Sous-total</span><strong>{formatXof(receipt.subtotal)}</strong></div>
        {Number(receipt.discountAmount) > 0 ? <div className="receipt-total-row"><span>Remise</span><strong>− {formatXof(receipt.discountAmount)}</strong></div> : null}
        <div className="receipt-grand-total"><span>TOTAL PAYÉ</span><strong>{formatXof(receipt.total)}</strong></div>
        <div className="receipt-rule" />
        <h2>Règlement</h2>
        {receipt.payments.map((payment, index) => <div className="receipt-total-row" key={index}><span>{payment.method === "CASH" ? "Espèces" : payment.method === "TMONEY" ? "TMoney" : "Flooz"}</span><strong>{formatXof(payment.amount)}</strong></div>)}
        {receipt.payments.some((payment) => Number(payment.changeGiven) > 0) ? <div className="receipt-total-row"><span>Monnaie rendue</span><strong>{formatXof(receipt.payments.reduce((sum, p) => sum.plus(p.changeGiven ?? "0"), new Decimal(0)))}</strong></div> : null}
        <footer>{receipt.receipt.footerMessage || "Merci de votre confiance et à bientôt !"}</footer>
      </article>
    </main>
  );
}

