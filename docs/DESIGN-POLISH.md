# Design polish

Signed-in iPhone Safari was rendering headings and body in a Times-like serif. The stylesheet did set a sans stack, and Inter was imported. WebKit still computed `-webkit-standard`.

`body { font-family: var(--font) }` was followed by `body, button, input, textarea, select { font: inherit }`. The `font` shorthand resets `font-family`. Body then inherited from `html`, which had no family of its own, so iOS used Times. Putting `-apple-system` inside a custom property is also unsafe in WebKit: that declaration is dropped. The family is now written on `html` directly: `-apple-system`, `system-ui`, then Inter.

The service worker stays network-first for navigations and for CSS, scripts, and fonts. Its cache name includes a version, and activate deletes every other cache, so a new deploy does not keep serving the previous HTML or CSS.

Screenshots are WebKit at a 390×844 viewport, light and dark, before and after.

## Before

![Sign in, light](screenshots/polish/before/sign-in-light.png)
![Sign in, dark](screenshots/polish/before/sign-in-dark.png)
![Onboarding, light](screenshots/polish/before/onboarding-light.png)
![Onboarding, dark](screenshots/polish/before/onboarding-dark.png)
![Home, light](screenshots/polish/before/home-light.png)
![Home, dark](screenshots/polish/before/home-dark.png)
![Today, light](screenshots/polish/before/today-light.png)
![Today, dark](screenshots/polish/before/today-dark.png)
![Money, light](screenshots/polish/before/money-light.png)
![Money, dark](screenshots/polish/before/money-dark.png)
![Family, light](screenshots/polish/before/family-light.png)
![Family, dark](screenshots/polish/before/family-dark.png)
![Quick add, light](screenshots/polish/before/quick-add-light.png)
![Quick add, dark](screenshots/polish/before/quick-add-dark.png)
![Profile, light](screenshots/polish/before/profile-light.png)
![Profile, dark](screenshots/polish/before/profile-dark.png)
![Invite, light](screenshots/polish/before/invite-light.png)
![Invite, dark](screenshots/polish/before/invite-dark.png)
![Offline, light](screenshots/polish/before/offline-light.png)
![Offline, dark](screenshots/polish/before/offline-dark.png)

## After

![Sign in, light](screenshots/polish/after/sign-in-light.png)
![Sign in, dark](screenshots/polish/after/sign-in-dark.png)
![Onboarding, light](screenshots/polish/after/onboarding-light.png)
![Onboarding, dark](screenshots/polish/after/onboarding-dark.png)
![Home, light](screenshots/polish/after/home-light.png)
![Home, dark](screenshots/polish/after/home-dark.png)
![Today, light](screenshots/polish/after/today-light.png)
![Today, dark](screenshots/polish/after/today-dark.png)
![Money, light](screenshots/polish/after/money-light.png)
![Money, dark](screenshots/polish/after/money-dark.png)
![Family, light](screenshots/polish/after/family-light.png)
![Family, dark](screenshots/polish/after/family-dark.png)
![Quick add, light](screenshots/polish/after/quick-add-light.png)
![Quick add, dark](screenshots/polish/after/quick-add-dark.png)
![Profile, light](screenshots/polish/after/profile-light.png)
![Profile, dark](screenshots/polish/after/profile-dark.png)
![Invite, light](screenshots/polish/after/invite-light.png)
![Invite, dark](screenshots/polish/after/invite-dark.png)
![Offline, light](screenshots/polish/after/offline-light.png)
![Offline, dark](screenshots/polish/after/offline-dark.png)
