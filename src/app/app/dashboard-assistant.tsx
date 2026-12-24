"use client";

import { useState, type FormEvent } from "react";
import { Bot, Send, Sparkles } from "lucide-react";
import {
  answerRetailQuestion,
  type AssistantContext,
  type RevenueForecast,
} from "@/server/services/retail-intelligence";

type Props = {
  forecast: RevenueForecast;
  revenue: string;
  salesCount: string;
  canViewStock: boolean;\n  stockAlerts: AssistantContext["stockAlerts"];
  topProducts: AssistantContext["topProducts"];
};

const SUGGESTIONS = [
  "Fais-moi le résumé de la boutique",
  "Quelle est la prévision de cette semaine ?",
  "Quels produits sont en alerte de stock ?",
  "Quels sont mes meilleurs produits ?",
];

function money(value: number): string {
  return new Intl.NumberFormat("fr-TG", { maximumFractionDigits: 0 }).format(value) + " FCFA";
}

export default function DashboardAssistant({ forecast, revenue, salesCount, canViewStock, stockAlerts, topProducts }: Props) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("Bonjour ! Je suis votre assistant de gestion. Je peux analyser les indicateurs disponibles et vous aider à repérer les priorités de la boutique.");
  const [lastQuestion, setLastQuestion] = useState("");

  const context: AssistantContext = { forecast, revenue, salesCount, canViewStock, stockAlerts, topProducts };

  function ask(value: string) {
    const clean = value.trim();
    if (!clean) return;
    setLastQuestion(clean);
    setAnswer(answerRetailQuestion(clean, context));
    setQuestion("");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    ask(question);
  }

  return (
    <section className="dashboard-intelligence-grid" aria-label="Prévisions et assistant intelligent">
      <article className="dashboard-card forecast-card">
        <div className="dashboard-card-heading">
          <div>
            <p className="intelligence-eyebrow"><Sparkles size={13} /> ANALYSE PRÉDICTIVE</p>
            <h2>Les 7 prochains jours</h2>
            <p>Projection indicative à partir des 30 derniers jours de ventes nettes.</p>
          </div>
          <span className="intelligence-icon"><Sparkles size={19} /></span>
        </div>
        {forecast.available ? (
          <>
            <strong className="forecast-value">{money(forecast.weeklyRevenue)}</strong>
            <div className="forecast-meta">
              <span>Environ {money(forecast.dailyAverage)} par jour</span>
              {forecast.changePercent !== null ? <span className="forecast-change">Évolution récente : {forecast.changePercent > 0 ? "+" : ""}{forecast.changePercent.toLocaleString("fr-TG", { maximumFractionDigits: 1 })} %</span> : null}\n              <span className={"forecast-trend forecast-trend-" + forecast.trend}>
                {forecast.trend === "up" ? "↗ Tendance en hausse" : forecast.trend === "down" ? "↘ Tendance en baisse" : "→ Tendance stable"}
              </span>
            </div>
            <div className="forecast-confidence">
              <span>Couverture de l’historique</span>
              <strong>{forecast.confidence === "high" ? "Élevée" : forecast.confidence === "medium" ? "Moyenne" : "Faible"}</strong>
            </div>
            <div className="forecast-confidence-track"><span style={{ width: forecast.confidence === "high" ? "88%" : forecast.confidence === "medium" ? "62%" : "35%" }} /></div>
            <p className="forecast-disclaimer">Basée sur {forecast.activeDays} jour(s) avec ventes sur {forecast.historicalDays} jours observés. Ce montant est une estimation, pas une garantie.</p>
          </>
        ) : (
          <div className="intelligence-empty">
            <strong>Historique insuffisant</strong>
            <p>Enregistrez au moins 7 jours de ventes pour obtenir une première projection. La qualité de l’estimation s’améliorera avec davantage d’historique.</p>
          </div>
        )}
      </article>

      <article className="dashboard-card assistant-card">
        <div className="dashboard-card-heading">
          <div>
            <p className="intelligence-eyebrow"><Bot size={13} /> CONSEILLER DE GESTION</p>
            <h2>Votre assistant intelligent</h2>
            <p>Des réponses fondées sur les données réelles accessibles à votre compte.</p>
          </div>
          <span className="assistant-status"><span /> Disponible</span>
        </div>
        <div className="assistant-response" aria-live="polite">
          {lastQuestion ? <p className="assistant-question">{lastQuestion}</p> : null}
          <p>{answer}</p>
        </div>
        <div className="assistant-suggestions" aria-label="Questions suggérées">
          {SUGGESTIONS.map((suggestion) => (
            <button key={suggestion} type="button" onClick={() => ask(suggestion)}>{suggestion}</button>
          ))}
        </div>
        <form className="assistant-input" onSubmit={handleSubmit}>
          <label className="visually-hidden" htmlFor="dashboard-assistant-question">Votre question</label>
          <input id="dashboard-assistant-question" value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Posez une question sur votre boutique…" maxLength={240} />
          <button type="submit" aria-label="Envoyer la question" disabled={!question.trim()}><Send size={17} /></button>
        </form>
        <p className="assistant-note">Assistant analytique basé sur les données de la boutique. Il ne remplace pas une décision de gestion.</p>
      </article>
    </section>
  );
}
