"use client";

import { Printer, ReceiptText } from "lucide-react";

export default function PrintButton() {
  function print(mode: "a4" | "thermal") {
    document.body.classList.toggle("receipt-thermal", mode === "thermal");
    window.addEventListener("afterprint", () => {
      document.body.classList.remove("receipt-thermal");
    }, { once: true });
    window.print();
  }
  return (
    <div className="receipt-print-actions">
      <button className="receipt-print-button" type="button" onClick={() => print("a4")}>
        <Printer size={16} /> Imprimer A4 / PDF
      </button>
      <button className="receipt-print-button receipt-thermal-button" type="button" onClick={() => print("thermal")}>
        <ReceiptText size={16} /> Imprimer thermique
      </button>
    </div>
  );
}
