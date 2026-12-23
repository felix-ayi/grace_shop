import { describe, expect, it } from "vitest";
import { resolveDashboardRange, toDateKey } from "./dashboard-period";

describe("périodes du tableau de bord (Africa/Lome)", () => {
  const referenceDate = new Date("2026-03-02T18:45:00.000Z");

  it("inclut aujourd’hui dans les 7 jours et compare à la semaine précédente", () => {
    const { range } = resolveDashboardRange(
      { period: "last7Days" },
      referenceDate,
    );

    expect(toDateKey(range.start)).toBe("2026-02-24");
    expect(toDateKey(range.endExclusive)).toBe("2026-03-03");
    expect(toDateKey(range.comparisonStart)).toBe("2026-02-17");
    expect(range.dayCount).toBe(7);
  });

  it("calcule correctement le mois précédent, y compris les années", () => {
    const { range } = resolveDashboardRange(
      { period: "lastMonth" },
      new Date("2026-01-15T12:00:00.000Z"),
    );

    expect(toDateKey(range.start)).toBe("2025-12-01");
    expect(toDateKey(range.endExclusive)).toBe("2026-01-01");
    expect(range.dayCount).toBe(31);
  });

  it("traite la date de fin personnalisée comme inclusive", () => {
    const { range } = resolveDashboardRange({
      period: "custom",
      start: "2026-02-28",
      end: "2026-03-02",
    });

    expect(toDateKey(range.start)).toBe("2026-02-28");
    expect(toDateKey(range.endExclusive)).toBe("2026-03-03");
    expect(range.dayCount).toBe(3);
  });

  it("signale une plage invalide au lieu de l’interpréter silencieusement", () => {
    const result = resolveDashboardRange({
      period: "custom",
      start: "2026-03-03",
      end: "2026-03-01",
    });

    expect(result.invalidFilter).toBe(true);
    expect(result.range.period).toBe("today");
  });
});
