"use client";

import { formatCents, weekdayDate } from "@/lib/format";
import type { Forecast } from "@/lib/forecast";

function money(cents: number) {
  return <span className={cents < 0 ? "rose nums" : "nums"}>{formatCents(cents)}</span>;
}

export function ForecastCard({ forecast, lowestCents, compact = false }: { forecast: Forecast; lowestCents?: number; compact?: boolean }) {
  const payday = forecast.nextPayDate ? weekdayDate(forecast.nextPayDate) : "";
  return (
    <>
      <button className={compact ? "forecast-grid" : "card forecast-card"} type="button" popoverTarget="coming-up" data-testid="forecast" data-lowest={lowestCents ?? forecast.lowestCents}>
        {compact ? null : <span className="eyebrow">Forecast</span>}
        {compact ? null : <span className="forecast-line"><span>Should have today</span>{money(forecast.currentCents)}</span>}
        <span className="forecast-line"><span>{compact ? "Low point" : "Lowest before next payday"}</span>{money(forecast.lowestCents)}</span>
        {forecast.onPaydayCents != null ? <span className="forecast-line"><span>{compact ? "Payday" : `On next payday (${payday})`}</span>{money(forecast.onPaydayCents)}</span> : null}
        <span className="forecast-line"><span>{compact ? "Month end" : "After all bills this month"}</span>{money(forecast.monthEndCents)}</span>
        {forecast.warning ? <span className="rose" data-testid="forecast-warning">This drops below zero.</span> : <span className="meta">{compact ? "Details" : "Tap for the coming weeks."}</span>}
      </button>
      <div id="coming-up" popover="auto" className="sheet">
        <p className="eyebrow">Coming up</p>
        {forecast.timeline.length === 0 ? <p className="meta">Nothing scheduled in the next six weeks.</p> : (
          <div className="group">
            {forecast.timeline.map((row) => (
              <div key={`${row.kind}-${row.id}-${row.date}`} className={row.lowest ? "group-row forecast-low" : "group-row"}>
                <div>
                  <strong>{row.name}</strong>
                  <p className="meta">{weekdayDate(row.date)}{row.lowest ? " · Lowest" : ""}</p>
                </div>
                <span className="stack">
                  <span className={row.amountCents < 0 ? "rose" : "money-in"}>{formatCents(row.amountCents)}</span>
                  <span className="meta">{formatCents(row.balanceCents)}</span>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
