# new-design (Bambu-style redesign)

Preview: `python3 -m http.server 8770` from the repo root, open `/new-design/`.
All pages use `<base href="../">`, so paths in HTML are written from the repo root.

- `index.html` main page, `classes-schedule.html`, `sunday-hiit.html`, `terms.html`, `jobs.html`
- `css/` bambu-components (Bambu's component CSS), new-design (our overrides), modals (popups), pages (sub-pages)
- `js/` class-schedule (slot booking popup), rzp-fullscreen (hides our popup while Razorpay is open), google-reviews-api.draft (not live)
- `assets/video/`, `assets/photos/`, `assets/coaches/`: Bambu placeholders. Replace before going live.

Revert everything: delete this folder.
