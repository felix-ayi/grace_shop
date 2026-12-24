import "server-only";
import { isPayGateRegistrationAccepted, payGateNetwork } from "@/lib/mobile-payment";

const API_BASE = (process.env.PAYGATE_GLOBAL_API_URL || "https://paygateglobal.com/api").replace(/\/$/, "");

function token() {
  const value = process.env.PAYGATE_GLOBAL_API_TOKEN;
  if (!value) throw new Error("Les paiements mobiles ne sont pas configurés. Ajoutez PAYGATE_GLOBAL_API_TOKEN.");
  return value;
}

async function post(path: string, body: Record<string, string | number>) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ auth_token: token(), ...body }),
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error("Le service de paiement est momentanément indisponible.");
  const data: unknown = await response.json();
  if (!data || typeof data !== "object") throw new Error("Réponse PayGate invalide.");
  return data as Record<string, unknown>;
}

export async function initiatePayGatePayment(input: {
  phoneNumber: string; amount: number; identifier: string; network: "TMONEY" | "FLOOZ";
}) {
  const result = await post("/v1/pay", {
    phone_number: input.phoneNumber,
    amount: input.amount,
    identifier: input.identifier,
    network: payGateNetwork(input.network),
    description: "Paiement SMART BOUTIQUE",
  });
  if (!isPayGateRegistrationAccepted(result.status) || (typeof result.tx_reference !== "string" && typeof result.tx_reference !== "number")) {
    throw new Error("PayGate n’a pas accepté la demande de paiement.");
  }
  return { txReference: String(result.tx_reference) };
}

export async function getPayGatePaymentStatus(txReference: string) {
  return post("/v1/status", { tx_reference: txReference });
}
