export type ForecastConfidence = "low" | "medium" | "high";
export type ForecastTrend = "up" | "down" | "stable" | "insufficient";

export type RevenueForecast = {
  available: boolean;
  dailyAverage: number;
  weeklyRevenue: number;
  changePercent: number | null;
  trend: ForecastTrend;
  confidence: ForecastConfidence;
  activeDays: number;
  historicalDays: number;
};

const FORECAST_DAYS = 7;
const MIN_HISTORY_DAYS = 7;

export function buildRevenueForecast(dailyRevenue: readonly number[]): RevenueForecast {
  const values = dailyRevenue.map((value) => Number.isFinite(value) ? Math.max(0, value) : 0);
  const historicalDays = values.length;
  const activeDays = values.filter((value) => value > 0).length;

  if (historicalDays < MIN_HISTORY_DAYS) {
    return { available: false, dailyAverage: 0, weeklyRevenue: 0, changePercent: null, trend: "insufficient", confidence: "low", activeDays, historicalDays };
  }

  const recent = values.slice(-7);
  const previous = values.slice(-14, -7);
  const recentAverage = recent.reduce((sum, value) => sum + value, 0) / recent.length;
  const previousAverage = previous.length ? previous.reduce((sum, value) => sum + value, 0) / previous.length : recentAverage;
  const weightedRecent = recent.reduce((sum, value, index) => sum + value * (index + 1), 0) / (recent.length * (recent.length + 1) / 2);
  const dailyAverage = Math.max(0, weightedRecent * 0.7 + previousAverage * 0.3);
  const changePercent = previousAverage === 0 ? (recentAverage === 0 ? 0 : null) : ((recentAverage - previousAverage) / previousAverage) * 100;
  const trend: ForecastTrend = changePercent === null ? (recentAverage > 0 ? "up" : "stable") : changePercent > 5 ? "up" : changePercent < -5 ? "down" : "stable";
  const confidence: ForecastConfidence = historicalDays >= 28 && activeDays >= 14 ? "high" : historicalDays >= 14 && activeDays >= 7 ? "medium" : "low";

  return { available: true, dailyAverage: Math.round(dailyAverage), weeklyRevenue: Math.round(dailyAverage * FORECAST_DAYS), changePercent: changePercent === null ? null : Math.round(changePercent * 10) / 10, trend, confidence, activeDays, historicalDays };
}

export type AssistantContext = {
  forecast: RevenueForecast;
  revenue: string;
  salesCount: string;
  canViewStock: boolean;
  stockAlerts: { name: string; isOutOfStock: boolean }[];
  topProducts: { name: string; label: string }[];
};

export function answerRetailQuestion(question: string, context: AssistantContext): string {
  const query = question.trim().toLocaleLowerCase("fr-TG");
  if (!query) return "Posez-moi une question sur vos ventes, vos prévisions, vos produits ou votre stock.";

  if (/stock|rupture|alerte|réappro|approvision/.test(query)) {
    if (!context.canViewStock) return "Votre compte ne dispose pas de l’autorisation nécessaire pour consulter les niveaux de stock.";
    if (context.stockAlerts.length === 0) return "Bonne nouvelle : aucun produit n’est actuellement au seuil d’alerte parmi les articles surveillés.";
    const names = context.stockAlerts.slice(0, 5).map((item) => item.name + (item.isOutOfStock ? " (rupture)" : " (stock faible)"));
    return "J’ai repéré " + context.stockAlerts.length + " produit(s) à surveiller : " + names.join(", ") + ". Vérifiez les quantités avant les prochaines ventes et planifiez les entrées de stock nécessaires.";
  }

  if (/prévision|prévoir|avenir|semaine|demain|projection|estimer/.test(query)) {
    if (!context.forecast.available) return "Je n’ai pas encore assez d’historique exploitable pour établir une prévision fiable. Enregistrez régulièrement les ventes ; il faut au minimum 7 jours d’historique.";
    const direction = context.forecast.trend === "up" ? "une tendance récente à la hausse" : context.forecast.trend === "down" ? "une tendance récente à la baisse" : "une activité relativement stable";
    const money = new Intl.NumberFormat("fr-TG").format(context.forecast.weeklyRevenue);
    const daily = new Intl.NumberFormat("fr-TG").format(context.forecast.dailyAverage);
    const confidence = context.forecast.confidence === "high" ? "élevée" : context.forecast.confidence === "medium" ? "moyenne" : "faible";
    return "Sur la base des " + context.forecast.historicalDays + " derniers jours, la projection indicative pour les 7 prochains jours est de " + money + " FCFA (environ " + daily + " FCFA par jour). Les ventes montrent " + direction + ". Couverture de l’historique : " + confidence + ". Ce chiffre est une estimation, pas une garantie.";
  }

  if (/produit|article|best|meilleur|vendu/.test(query)) {
    if (context.topProducts.length === 0) return "Je ne dispose pas encore de ventes de produits sur la période affichée.";
    return "Les produits les plus performants sur la période affichée sont : " + context.topProducts.slice(0, 5).map((item, index) => (index + 1) + ". " + item.name + " (" + item.label + ")").join(" ; ") + ". Vous pouvez vérifier leur disponibilité pour éviter les ruptures.";
  }

  if (/résumé|resume|situation|activité|activite|chiffre|vente/.test(query)) {
    const forecastText = context.forecast.available ? " La projection des 7 prochains jours est d’environ " + new Intl.NumberFormat("fr-TG").format(context.forecast.weeklyRevenue) + " FCFA." : " L’historique est encore insuffisant pour une prévision.";
    const stockSummary = context.canViewStock ? context.stockAlerts.length + " alerte(s) de stock" : "état du stock non accessible avec vos droits";
    return "Voici les indicateurs de la période affichée : " + context.revenue + " de chiffre d’affaires net, " + context.salesCount + " vente(s) et " + stockSummary + "." + forecastText;
  }

  return "Je peux vous aider à comprendre les ventes, estimer l’activité des 7 prochains jours, identifier les produits les plus vendus ou repérer les alertes de stock. Essayez une de ces questions.";
}
