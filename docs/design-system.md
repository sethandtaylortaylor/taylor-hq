# Taylor HQ design system

A calm iPhone app for one household. Oat background, pine accent, one job per screen.

## Type

System font: `-apple-system`, `BlinkMacSystemFont`, `system-ui`, `Segoe UI`, `Inter`, `sans-serif`. Do not put `-apple-system` inside a CSS variable.

| Role | Size / line | Weight |
| --- | --- | --- |
| Large Title | 34 / 41 | 700 |
| Title 2 | 22 / 28 | 600 |
| Headline | 17 / 22 | 600 |
| Body | 17 / 22 | 400 |
| Subhead | 15 / 20 | 400 |
| Footnote | 13 / 18 | 400 |
| Caption | 12 / 16 | 600 |

Money uses tabular numbers.

## Space and shape

8-point scale: 8, 16, 24, 32, 40. Cards use a 16px radius. Inset rows and fields use 12px. Chips are pills. Tap targets are at least 44px. Content clears the tab bar with bottom padding. Honor `safe-area-inset` and `prefers-reduced-motion`.

## Color

One accent, pine. Oat surfaces in light mode, elevated charcoal in dark mode. Person pastels stay on avatars and dots. Green is money in. Red is money out and warnings. Contrast meets WCAG AA for text on those surfaces.

## Motion

Sheets slide up. Buttons press in slightly. Nothing moves when the user asks for reduced motion.
