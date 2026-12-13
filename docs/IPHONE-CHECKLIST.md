# iPhone checklist for Seth

The automated run covered a desktop browser at iPhone sizes (390×844 and 430×932), light and dark. These checks need a real iPhone on iOS 16.4 or later. Nothing here costs money.

## Install (acceptance test 18)

1. Open the production URL in Safari.
2. Tap Share → Add to Home Screen.
3. Confirm the icon is the pine mark and the name is Taylor HQ.
4. Open it from the Home Screen. It should be full screen, without Safari's toolbar.

## Passkey / Face ID (acceptance test 3)

1. Sign in once with your email and password.
2. Profile → Add a passkey. Approve with Face ID.
3. Sign out.
4. Sign in with a passkey. Face ID should open the same household.

## Stay signed in (Home Screen)

1. Sign in with email and password, then open the app from the Home Screen.
2. Swipe it away in the app switcher.
3. Open it again from the icon. You should land on Home, not the sign-in screen.

The cloud browser registered a passkey with a virtual authenticator on `localhost`. Face ID itself was not available there.

## Web push (acceptance test 17)

1. Install the app to the Home Screen first. iOS only delivers web push to installed Home Screen apps.
2. Profile → Notifications. Allow notifications when asked.
3. Set quiet hours to a window you are outside of, and save.
4. Create an event a few minutes ahead, or wait for the reminder dispatcher (every 15 minutes once `APP_URL` and `CRON_SECRET` are set).
5. Confirm a notification arrives.
6. Set quiet hours so they include the current time. Confirm the next reminder does **not** arrive until quiet hours end.
7. Set the morning digest to a minute from now (outside quiet hours) and confirm one summary arrives.

## Layout spot-check (acceptance test 21)

1. Home, Today, Money, Family, and Profile in light and dark (Profile → Appearance).
2. No sideways scrolling.
3. The tab pill and the + button sit above the home indicator.
4. Buttons are comfortable to tap.
5. Increase text size (Settings → Accessibility → Display → Larger Text) and confirm money figures are still fully visible.
