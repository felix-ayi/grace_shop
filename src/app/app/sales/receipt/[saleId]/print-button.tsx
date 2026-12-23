"use client";

import { Printer } from "lucide-react";

export default function PrintButton() {
  return <button className="receipt-print-button" type="button" onClick={() => window.print()}><Printer size={16}/> Imprimer le reçu</button>;
}
