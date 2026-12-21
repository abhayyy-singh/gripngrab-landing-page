// DRAFT, not live. To use: copy to /api/google-reviews.js in the repo root, then set
// GOOGLE_PLACES_API_KEY and GOOGLE_PLACE_ID in Vercel env vars. Read-only; touches no booking or payment logic.
// Returns { count, rating } from Google Places API (New). Cached 6 hours so Google is not called on every visit.
module.exports = async (req, res) => {
  try {
    const key = process.env.GOOGLE_PLACES_API_KEY, id = process.env.GOOGLE_PLACE_ID;
    if (!key || !id) return res.status(503).json({ error: 'not configured' });
    const r = await fetch('https://places.googleapis.com/v1/places/' + encodeURIComponent(id), {
      headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'userRatingCount,rating' }
    });
    if (!r.ok) return res.status(502).json({ error: 'google ' + r.status });
    const d = await r.json();
    res.setHeader('Cache-Control', 's-maxage=21600, stale-while-revalidate=86400');
    res.status(200).json({ count: d.userRatingCount || 0, rating: d.rating || null });
  } catch (e) { res.status(500).json({ error: 'failed' }); }
};
