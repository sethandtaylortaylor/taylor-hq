# Design System — Taylor HQ

Morning light through trees: an oat-to-sage gradient, frosted cards, pine actions, and a color for each person. Tokens live in `src/app/globals.css`.

Light background runs from `#F7EEE4` to `#EDF0E8`. Ink is `#1E2320`, secondary `#555C57`, tertiary `#626863`. Pine is `#2E6A55`. Dark mode uses `#1C1A17` to `#121513`, with pine `#86C9AE`.

People: Seth sky, Taylor rose, Zayn green, Judah gold, Maizy lilac, McLaren clay. Color marks people and real status, not decoration.

Type is the Apple system font first (`-apple-system`, then `system-ui`), with self-hosted Inter only when that is missing. The stack is set on `html` itself. A `font` shorthand must not follow it on `body`, and `-apple-system` must not be stored in a custom property: WebKit drops that declaration and paints Times. Scale: large title 34/41 bold, title 22/28 semibold, headline 17/22 semibold, body 17/22 regular, subhead 15/20, footnote 13/18. Weights are 400, 600, and 700. Money and times use tabular figures. Body text stays at least 15px.

Layout is an 8pt grid. Side margins are 20px, or the safe-area inset when that is larger. Cards are grouped and inset: 16px radius, a hairline, and a very light shadow. The tab bar is a frosted strip on the bottom safe area. The Quick Add control is a 52px pine circle. Fields and buttons are at least 44px tall, with 12px corners.

Icons are Lucide at a 1.75px stroke. No emoji as icons. Empty states are a quiet line glyph, one sentence, and one action. Home hides a card that has nothing to show.

Light and dark pairs were chosen to meet WCAG AA for text and 3:1 for UI marks, including the now line.
