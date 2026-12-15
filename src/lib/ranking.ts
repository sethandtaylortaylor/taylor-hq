export const CARD_IDS = [
  "next_up",
  "overdue",
  "bills_before_payday",
  "left_until_payday",
  "dinner",
  "church_and_kids",
  "on_the_list",
  "goals",
  "recent_updates",
] as const;

export type CardId = (typeof CARD_IDS)[number];

export type CardPref = { id: CardId; hidden: boolean };

/** Old saved orders were a bare array and hid cards from the previous Home. Version 2 starts clean. */
export const HOME_CARDS_VERSION = 2;

export function parseHomeCards(raw: unknown): CardPref[] {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [];
  const record = raw as { v?: unknown; cards?: unknown };
  if (record.v !== HOME_CARDS_VERSION || !Array.isArray(record.cards)) return [];
  return record.cards.filter((card): card is CardPref => {
    if (!card || typeof card !== "object") return false;
    const id = (card as CardPref).id;
    return CARD_IDS.includes(id) && typeof (card as CardPref).hidden === "boolean";
  });
}

export function packHomeCards(cards: CardPref[]) {
  return { v: HOME_CARDS_VERSION, cards };
}

export type RankInput = {
  hoursUntilNextEvent: number | null;
  overdueCount: number;
  billsBeforePayday: number;
  hasCashflow: boolean;
  hasDinner: boolean;
  hasChurchOrKids: boolean;
  uncheckedItems: number;
  hasGoal: boolean;
  hasActivity: boolean;
  prefs: CardPref[];
};

export type RankedCard = { id: CardId; score: number };

export function rankHomeCards(input: RankInput): RankedCard[] {
  const present: RankedCard[] = [];
  if (input.hoursUntilNextEvent != null && input.hoursUntilNextEvent >= 0 && input.hoursUntilNextEvent <= 24 * 7) {
    const hours = input.hoursUntilNextEvent;
    const score = hours <= 3 ? 950 : hours <= 24 ? 720 : 450;
    present.push({ id: "next_up", score });
  }
  if (input.overdueCount > 0) present.push({ id: "overdue", score: 1000 });
  if (input.billsBeforePayday > 0) present.push({ id: "bills_before_payday", score: 700 });
  if (input.hasCashflow) present.push({ id: "left_until_payday", score: 680 });
  if (input.hasDinner) present.push({ id: "dinner", score: 500 });
  if (input.hasChurchOrKids) present.push({ id: "church_and_kids", score: 400 });
  if (input.hasGoal) present.push({ id: "goals", score: 300 });
  if (input.uncheckedItems > 0) present.push({ id: "on_the_list", score: 200 });
  if (input.hasActivity) present.push({ id: "recent_updates", score: 100 });

  const byId = new Map(present.map((card) => [card.id, card]));
  if (input.prefs.length === 0) {
    return present.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  }

  const ordered: RankedCard[] = [];
  const seen = new Set<CardId>();
  for (const pref of input.prefs) {
    seen.add(pref.id);
    if (pref.hidden) continue;
    const card = byId.get(pref.id);
    if (card) ordered.push(card);
  }
  const rest = present.filter((card) => !seen.has(card.id)).sort((a, b) => b.score - a.score);
  return [...ordered, ...rest];
}

export function moveCard(prefs: CardPref[], id: CardId, direction: -1 | 1, visibleIds: CardId[]): CardPref[] {
  const order = prefs.length
    ? prefs.map((pref) => pref.id)
    : CARD_IDS.filter((cardId) => visibleIds.includes(cardId) || prefs.some((pref) => pref.id === cardId));
  const base = order.length ? order : [...visibleIds];
  const index = base.indexOf(id);
  const swap = index + direction;
  if (index < 0 || swap < 0 || swap >= base.length) return normalize(base, prefs);
  const next = base.slice();
  const [item] = next.splice(index, 1);
  next.splice(swap, 0, item!);
  return normalize(next, prefs);
}

export function hideCard(prefs: CardPref[], id: CardId, visibleIds: CardId[]): CardPref[] {
  const order = prefs.length ? prefs.map((pref) => pref.id) : visibleIds;
  const hidden = new Set(prefs.filter((pref) => pref.hidden).map((pref) => pref.id));
  hidden.add(id);
  return order.map((cardId) => ({ id: cardId, hidden: hidden.has(cardId) }));
}

function normalize(order: CardId[], prefs: CardPref[]): CardPref[] {
  const hidden = new Set(prefs.filter((pref) => pref.hidden).map((pref) => pref.id));
  return order.map((id) => ({ id, hidden: hidden.has(id) }));
}
