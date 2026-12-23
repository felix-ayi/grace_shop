import Decimal from "decimal.js";

function groupThousands(integer: string): string {
  return integer.replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f");
}

export function formatXof(value: Decimal.Value): string {
  const amount = new Decimal(value);
  const fixed = amount.toFixed(0);
  const [integer, fraction] = fixed.split(".");
  const formatted = `${groupThousands(integer)}${fraction ? `,${fraction}` : ""}`;

  return `${formatted}\u00a0FCFA`;
}

export function formatQuantity(value: Decimal.Value): string {
  const quantity = new Decimal(value);
  const fixed = quantity.toFixed(3).replace(/\.?0+$/, "");
  const [integer, fraction] = fixed.split(".");

  return `${groupThousands(integer)}${fraction ? `,${fraction}` : ""}`;
}

export function formatPercent(value: string): string {
  return `${value.replace(".", ",")}\u00a0%`;
}
