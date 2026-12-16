import Link from "next/link";
import { ScreenHeader } from "@/components/screen-header";
import { MealForm } from "@/components/add-menu";
import { Plus } from "lucide-react";
import { weekdayDate } from "@/lib/format";
import { requireContext } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { localDate } from "@/lib/time";

export default async function MealsPage() {
  const ctx = await requireContext();
  const today = localDate(new Date(), ctx.household.time_zone);
  const supabase = await createClient();
  const { data } = await supabase
    .from("meals")
    .select("id, meal_date, title, ingredients")
    .eq("household_id", ctx.household.id)
    .order("meal_date");
  return (
    <>
      <ScreenHeader
        eyebrow="Weekly menu"
        title="Meals"
        trailing={
          <button className="round-add" popoverTarget="new-meal" aria-label="Plan a meal">
            <Plus size={21} />
          </button>
        }
      />
      <div id="new-meal" popover="auto" className="sheet composer">
        <header className="composer-head">
          <h2>Plan dinner</h2>
          <button popoverTarget="new-meal" popoverTargetAction="hide">
            Close
          </button>
        </header>
        <MealForm today={today} />
      </div>
      <p className="group-label">On the menu</p>
      <div className="group">
        {(data ?? []).length === 0 ? (
          <button className="empty-dinner" popoverTarget="new-meal">
            <strong>What’s for dinner?</strong>
            <span>+ Plan your first meal</span>
          </button>
        ) : (
          (data ?? []).map((meal) => (
            <div key={meal.id} className="group-row">
              <div>
                <strong>{meal.title}</strong>
                <p className="meta">{weekdayDate(meal.meal_date as string)}</p>
              </div>
            </div>
          ))
        )}
      </div>
      <p>
        <Link href="/family">Back to More</Link>
      </p>
    </>
  );
}
