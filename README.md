# Grip&Grab website

Static site (Vercel) + serverless API.

## Pages (root)
- `index.html` home · `classes-schedule.html` class booking · `terms.html` · `jobs.html`
- `sunday-hiit.html` (hidden from nav) · `workshop.html` (old landing page, kept because the URL may be shared)
- `admin/`, `staff/` dashboards (do not edit for design work)

## Shared code (root)
- `style.css`, `script.js` base styles/logic; `daypass.js`, `trial-paid.js`, `notify-leads.js`, `slot-config.js`, `terms-consent.js` payment/forms.

## New design (`new-design/`)
- `css/` bambu-components, new-design, modals, pages · `js/` class-schedule (slot booking), rzp-fullscreen
- `assets/video` compressed mp4s · `assets/photos` posters and photos
- `video/` (root) holds the 3 review videos.

## API (`api/`)
- `razorpay-webhook.js` saves enrollments + sends emails · `send-email.js` email templates · `notify-*.js`, `job-apply.js`, `staff/`.

## Rules
- Prices always say "Inclusive of all taxes". No "1-on-1 / personal training" wording: sessions are personalized, not 1-on-1.
- Keep video under ~3 MB each (H.264, no audio unless needed). Re-compress before adding new media.
