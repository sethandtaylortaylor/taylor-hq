import { setMonthlyLimit } from "@/app/money/actions";
import { MoneyField } from "@/components/fields";
import { formatCents } from "@/lib/format";
import type { Domain } from "@/lib/domain";

export function MonthlyBudget({domain}: {domain:Domain}) {
  const month = domain.today.slice(0,7) + "-01";
  const label = new Date(month + "T12:00Z").toLocaleString("en-US",{month:"long",timeZone:"UTC"});
  const rows = domain.limits;
  const planned = rows.reduce((n,r) => n+r.planned,0);
  const used = rows.reduce((n,r) => n+r.used,0);
  if (domain.budgetError) return <p role="alert">Couldn’t load all budget data. Refresh to try again.</p>;
  function form(name?:string, amount?:number) {
    return <form action={setMonthlyLimit} className="group-pad">
      <input type="hidden" name="month" value={month}/>
      {name ? <input type="hidden" name="category" value={name}/> :
        <label className="field"><span>Category</span><input list="categories" name="category" maxLength={40} required placeholder="Groceries"/></label>}
      <MoneyField name="amount" label="Monthly limit" required defaultValue={amount == null ? "" : (amount/100).toFixed(2)}/>
      <button type="submit" className="primary">Save {label} limit</button>
    </form>;
  }
  return <section>
    <article className="brief">
      <span className="brief-label">{label} · Budgeted categories</span>
      <strong>{rows.length ? formatCents(Math.abs(planned-used)) + (used > planned ? " over" : " left") : "Plan this month"}</strong>
      <span>{rows.length ? formatCents(used) + " spent of " + formatCents(planned) : "Set a limit to track spending in a category."}</span>
    </article>
    <div className="group">
      {rows.map(r => <details className="compact" key={r.id}>
        <summary><span>{r.name}</span><span className={r.used > r.planned ? "rose nums" : "nums"}>{formatCents(r.used)} / {formatCents(r.planned)}</span>
          <span className="progress"><span style={{width:Math.min(100,100*r.used/Math.max(1,r.planned))+"%"}}/></span>
        </summary>
        {form(r.name,r.planned)}
      </details>)}
      <details className="compact"><summary>+ Set a category limit</summary>{form()}</details>
      <datalist id="categories">{domain.categoryNames.map(n => <option key={n} value={n}/>)}</datalist>
    </div>
    <p className="meta">Includes this month’s expenses across accounts in categories with limits. Tap a category to edit.</p>
  </section>;
}
