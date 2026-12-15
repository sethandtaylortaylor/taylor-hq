import Link from "next/link";
import { ScreenHeader } from "@/components/screen-header";
import { saveMeal } from "@/app/family/actions";
import { weekdayDate } from "@/lib/format";
import { requireContext } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { localDate } from "@/lib/time";

export default async function MealsPage() {
  const ctx = await requireContext();
  const today = localDate(new Date(), ctx.household.time_zone);
  const supabase = await createClient();
  const { data } = await supabase.from("meals").select("id, meal_date, title, ingredients").eq("household_id", ctx.household.id).order("meal_date");
  return (
    <>
      <ScreenHeader eyebrow="Dinners for the week" title="Meals" />
      <form action={saveMeal} className="card">
        <label className="field"><span>Dinner</span><input name="title" required placeholder="Tacos" aria-label="Meal title" /></label>
        <label className="field"><span>Date</span><input name="date" type="date" required defaultValue={today} aria-label="Meal date" /></label>
        <label className="field"><span>Ingredients</span><textarea name="ingredients" placeholder={"Tortillas\nCheese"} aria-label="Ingredients" /></label>
        <label className="row"><input type="checkbox" name="to_list" /> Add ingredients to the grocery list</label>
        <button className="primary" type="submit">Save meal</button>
      </form>
      <div className="group">
        {(data ?? []).length === 0 ? <p className="group-pad meta">No dinners planned.</p> : (data ?? []).map((meal) => (
          <div key={meal.id} className="group-row">
            <div>
              <strong>{meal.title}</strong>
              <p className="meta">{weekdayDate(meal.meal_date as string)}</p>
            </div>
          </div>
        ))}
      </div>
      <p><Link href="/family">Back to family</Link></p>
    </>
  );
}
