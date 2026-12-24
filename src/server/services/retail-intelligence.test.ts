import { describe, expect, it } from "vitest";
import { answerRetailQuestion, buildRevenueForecast, type AssistantContext } from "./retail-intelligence";

describe("prévisions commerciales", () => {
  it("refuse de prévoir avec moins de sept jours d’historique", () => {
    const result = buildRevenueForecast([100, 200, 150, 0, 120, 90]);
    expect(result.available).toBe(false);
    expect(result.trend).toBe("insufficient");
  });

  it("produit une projection positive avec un historique suffisant", () => {
    const result = buildRevenueForecast(Array.from({ length: 30 }, (_, index) => 1000 + index * 20));
    expect(result.available).toBe(true);
    expect(result.weeklyRevenue).toBeGreaterThan(0);
    expect(result.dailyAverage).toBeGreaterThan(0);
    expect(result.historicalDays).toBe(30);
    expect(result.confidence).toBe("high");
  });

  it("détecte une baisse récente sans produire de valeur négative", () => {
    const result = buildRevenueForecast([...Array(7).fill(1000), ...Array(7).fill(300)]);
    expect(result.trend).toBe("down");
    expect(result.weeklyRevenue).toBeGreaterThanOrEqual(0);
  });

  it("traite les valeurs invalides comme des jours sans ventes", () => {
    const result = buildRevenueForecast([100, 100, Number.NaN, 100, 100, 100, 100]);
    expect(result.available).toBe(true);
    expect(result.dailyAverage).toBeGreaterThan(0);
  });
});

describe("assistant commercial", () => {
  const context: AssistantContext = {
    forecast: buildRevenueForecast(Array(30).fill(5000)),
    revenue: "150 000 FCFA",
    salesCount: "12",
    canViewStock: true,
    stockAlerts: [{ name: "Riz 5 kg", isOutOfStock: true }],
    topProducts: [{ name: "Huile 1 L", label: "75 000 FCFA" }],
  };

  it("répond à une question sur les ruptures avec les produits connus", () => {
    const answer = answerRetailQuestion("Quels produits sont en rupture ?", context);
    expect(answer).toContain("Riz 5 kg");
    expect(answer).toContain("rupture");
  });

  it("respecte les droits d’accès au stock", () => {\n    const answer = answerRetailQuestion("Quels produits sont en rupture ?", { ...context, canViewStock: false, stockAlerts: [] });\n    expect(answer).toContain("ne dispose pas de l’autorisation");\n  });\n\n  it("répond aux questions de prévision avec une réserve explicite", () => {
    const answer = answerRetailQuestion("Quelle est la prévision de la semaine ?", context);
    expect(answer).toContain("7 prochains jours");
    expect(answer).toContain("estimation");
  });

  it("ne fabrique pas de réponse lorsqu’il ne reconnaît pas la question", () => {
    expect(answerRetailQuestion("Quel temps fera-t-il ?", context)).toContain("Je peux vous aider");
  });
});
