# GEO phase one — implementation notes

This additive static-site change does not modify React app logic, recommendation scoring, authentication, or Supabase schema. It preserves existing product paths. A full live catalog build and existing SEO tests must pass before merging.

- Public product pages expose only available catalog source URLs and verification dates; missing values stay explicit. Product JSON-LD uses the stable catalog identifier and common entity ID across languages, not invented reviews or offers.
- Twelve stable ingredient topics are eligible for publication. Only topics with at least three exact normalized ingredient-name matches are emitted. Products retain list-status labels. These pages are an index of catalog facts, not clinical advice or recommendations. Related products share the catalog category and market where recorded.
- Sitemap includes new pages and actual article dates. Product lastmod appears only when the approved catalog provides an explicit valid formula_updated_at value. Do not use build timestamps as update dates.
- llms.txt is refreshed with catalog counts on build; it is not a guarantee of AI search indexing.
- Explicit crawler sections repeat the existing private-path exclusions. Authorization and RLS remain the privacy boundary.

## Follow-up before production

- Run the existing deployment workflow on a PR (build/validate only; no deploy job). Review full-catalog output and a sample of sources and ingredient pages.
- Export a verified production slug registry before changing slug calculation. Preserve all existing aliases and URLs; do not switch to UUID-only paths without redirects.
- Check Search Console indexing, Cloudflare verified bot traffic, and non-branded AI answer citations. Baseline those measurements before setting targets.
- Develop source-verified product comparison articles manually; do not mass-generate clinical efficacy claims from INCI presence. Expand price and formula evidence only when reliable market-specific data is available.
- If a scheduled refresh is desired, implement it in a separate PR with a guard against publishing unexpectedly. The current production workflow deploys on pushes to main.
