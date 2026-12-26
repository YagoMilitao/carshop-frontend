# Rule: Rendering (Server vs Client Components)

- Server Components are the default when there is no need for
  interactivity or browser APIs.
- Client Components (`"use client"`) must be introduced at the smallest
  necessary boundary — never mark an entire tree as client for
  convenience.
- `developer` never adds `use client` indiscriminately; `architect`
  decides and technically justifies the Server vs Client choice when the
  task involves new structure.
- Public content prioritizes Server Components/Next's rendering when
  appropriate; interactive server state on the client uses TanStack
  Query (see [docs/rules/state-query.md](./state-query.md)) only when
  there is a real need for client-side interactivity.
- Caching and revalidation strategy (when the App Router is in use) are
  the responsibility of `architect`/`developer` and are reviewed by
  `reviewer`.

## Per-page strategy (CARSHOP-114 / CARSHOP-116 / CARSHOP-147 / CARSHOP-161)

Decision by `architect`, updated in `CARSHOP-116` to reflect the actual
state after integration with the `Work`s API:

| Page | Rendering today | Server/Client | Cache/revalidation |
|---|---|---|---|
| Home (`app/(public)/page.tsx`) | ISR — real fetches in parallel (`Promise.allSettled`) via `getWorks()` (`lib/api/works.ts`, `GET /works`) and `getHomeImage()` (`lib/api/home-image.server.ts`, `server-only`, `GET /home-image`), updated in `CARSHOP-144` / `CARSHOP-161`; then `getHomeReviews(works)` (`app/(public)/_lib/get-home-reviews.ts`, `server-only`, `CARSHOP-170`) — bounded fan-out over the public `GET /works/{workId}/comments` (no public cross-work listing exists) | Page and sections remain Server Components; one route-local Client island inside the Hero handles only remote resource-load recovery (`onError`) and its media/caption state | `getWorks()` cache (`revalidate` 3600s, `tags: ['works']`) + `getHomeImage()` (`revalidate` 300s, `tags: ['home-image', 'works']`) → effective Home ISR window 5m. Invalidation: `revalidateHomeImageTag` Server Action after the admin save in `/admin/imagem-da-home`; existing `works` invalidations also cover `GET /home-image`. Selection (`selectHomeWorks`): the Admin-configured image is the primary hero source (caption/link only when its `workId` resolves in the works list; that work is excluded from "Our Work", which takes the first 3 other works with cover). Fallback when the image is `null`, the request fails, or its host is not allowed by `isAllowedRemoteImageUrl` (mirrors `images.remotePatterns`): first work with a cover image, in API order, as hero, "Our Work" = next 3. If an allowed resource fails in the browser, the Hero Client island tries eligible, URL-deduplicated featured covers in order and then degrades to the typographic Hero. Silent, independent degradation per fetch: `console.error` (error only); no works with cover and no configured image → typographic Hero and "Our Work" omitted — no toast, no empty-state message. Reviews (`#reviews`, between "Our Work" and the Final CTA): `getWorkComments(workId, { retry, timeoutMs })` for the first 6 works in API order (`HOME_REVIEWS_WORKS_LIMIT`), budget `{ retries: 1, baseDelayMs: 500 }` with a Home-specific `shouldRetry` (retries `5xx` and network/timeout errors only, never `429`) + 5s timeout per attempt (worst case per revalidation: 1 `GET /works` + up to 6 comment requests); `/portfolio/[slug]` keeps the ADR-019 default budget; same Data Cache entry as `/portfolio/[slug]` (`revalidate` 300s, `tags: ['work-comments-{workId}']`), so admin moderation (`revalidateCommentsTag`) also refreshes the Home. `selectHomeReviews` keeps only `APPROVED`, non-empty, valid-date items, sorts `createdAt` desc (relative to the 6 sampled works) and caps at 3; the reviewer name is reduced to first name + last initial. `getHomeReviews` never rejects: per-work failures are logged (`workId` + error only) and skipped; no data or total failure → the section and its `#reviews` anchor are omitted. Known limitations (accepted): `429` is not retried — the backend limit (100 req/IP/15min) is shared by every server-side fetch from the frontend's IP, so retrying cannot succeed within the window and only burns the budget of other SSR pages; a `429` omits only that work and, since the Data Cache does not store non-`200` responses, the next ISR window tries again; correct per-client counting depends on the backend's `TRUST_PROXY_HOPS` being configured correctly on Render (backend/infra concern, not verifiable from the frontend). Tag `work-comments-{id}` is invalidated only by the frontend admin Server Actions; moderation done outside the frontend (Swagger, Postman, other clients) appears after up to 300s (`revalidate` TTL). Pre-existing backend behavior, out of Home scope: `GET /works/{workId}/comments` only checks that the work is not deleted, not that it is published, so approved comments of a draft are readable by anyone knowing its ID; the Home is unaffected because public `GET /works` (without `includeDrafts`) returns only published, non-deleted works — possible backend follow-up. Contact (`#contact`, `CARSHOP-171`, always the last section, evolves the former Final CTA): static, never depends on the works API; social links are resolved server-side from env via `getSocialLinks()` (`lib/social-links.ts`, `server-only`, synchronous, outside `Promise.allSettled`) and passed as a prop — static per build; without configured links only the channels block is omitted. No form, no endpoint. Every `/#contact` link (header, mobile menu, `HomeCtaActions`, `#services` CTA) is `ContactAnchorLink` (`components/contact/contact-anchor-link.tsx`), a minimal Client island with no state/effects: the App Router scrolls on same-page hash navigation but does not move focus, so on a plain left click it only focuses `#contact` (`tabIndex={-1}`, `preventScroll`); cross-route navigation and direct loads are covered by `ContactSectionFocus` (`components/contact/contact-section-focus.tsx`), a render-`null` Client island inside `#contact` whose mount-only effect focuses the section when `location.hash` is `#contact` and focus is not already inside it (`preventScroll`; no listeners, timers or `usePathname`). `ContactAnchorLink` is a thin wrapper over the generic `SectionAnchorLink` (`components/layout/section-anchor-link.tsx`, `CARSHOP-165`), which links to `/#<sectionId>` with the same same-page focus behavior. Our Work (`CARSHOP-165`): the section carries `id="our-work"` (`OUR_WORK_SECTION_ID`, `app/(public)/_lib/home-anchors.ts`) with `tabIndex={-1}`; on the Home, "View Our Work" in the Hero and `#contact` (`HomeCtaActions` `workTarget="home-section"`) is a `SectionAnchorLink` to `/#our-work`, falling back to `/portfolio` when there is no featured work (section omitted); "View all projects" keeps `/portfolio`. Project cards link to `/portfolio/[slug]`; the detail's back link stays `/portfolio`, and browser Back restores the Home scroll position (App Router default, no sticky header, so no `scroll-margin-top`) |
| Portfolio — listing (`app/(public)/portfolio/page.tsx`) | ISR — real fetch via `getWorks()` (`lib/api/works.ts`, `GET /works`); editorial layout updated in `CARSHOP-145` | Server Component (only `error.tsx` and `ErrorToast` are Client Components). No `loading.tsx` at `app/(public)/portfolio/`: a segment-level loading boundary there also wraps `/portfolio/[slug]`, streams before `notFound()` and turns unknown slugs into soft-404s (HTTP 200) — rejected in `CARSHOP-145` | `revalidate: WORKS_REVALIDATE_SECONDS` (3600s/1h) + `tags: ['works']` on Next's native `fetch` |
| Project Details (`app/(public)/portfolio/[slug]/page.tsx`) | ISR — `generateStaticParams()` via `getWorks()` (`GET /works`); body and `generateMetadata` via `getWorkBySlug(slug)` → `GET /works/{slug}` (`CARSHOP-146`). A backend `404` returns `undefined` → `notFound()` → the segment's `not-found.tsx` (real HTTP 404; Next does not store 404 responses in the Data Cache); any other failure propagates to the segment's `error.tsx`, which recovers with `retry()`. No `loading.tsx`/`Suspense` in or above this segment (it would stream before `notFound()` and produce soft-404s) | Server Component (async `generateMetadata`); Client Components limited to `ProjectGallery`, `GalleryLightbox`, `CommentForm`, `ErrorToast` and `error.tsx` | `revalidate: WORKS_REVALIDATE_SECONDS` (3600s) + `tags: ['works']`, retry with backoff + per-attempt timeout; per-request dedupe between `generateMetadata` and the page via `React.cache()` (native `fetch` memoization is disabled because the request carries an `AbortSignal`) |
| Admin (`app/(admin)/admin/**`) | Dynamic, never treated as cacheable public content | Server/Client decision per feature, outside the scope of this task | **Never cached as a public page**: `robots: { index: false, follow: false }` on the route itself (defense in depth) + `disallow: ['/admin', '/admin/']` in `app/robots.ts`; no authenticated/sensitive response should reuse public route cache |

Retired institutional routes (`CARSHOP-164`): `/about`, `/services` and
`/contact` have no page; `redirects()` in `next.config.mjs` answers them with
a permanent redirect (308) to `/#about`, `/#services` and `/#contact`. Arrival
focus is handled by `HomeSectionFocus` and `ContactSectionFocus`.

The Home `#services` section lists real work category names only
(`groupWorksByCategory`, `CARSHOP-147`): key = `category` NFC-normalized,
trimmed, whitespace collapsed and lower-cased (`pt-BR`), no stemming/synonyms,
accents preserved; label = first occurrence as sent by the API; empty
categories discarded; order = first appearance in API order.

General criterion: the static/dynamic/ISR choice is based on the
characteristics of the displayed data (public content that rarely
changes → static; public content dependent on an API with periodic
updates → ISR; authenticated/sensitive content → always dynamic and
never cached as public), not a single rule applied to the whole app.

## Technical SEO (CARSHOP-114)

- `app/layout.tsx` defines the metadata foundation (`title` with
  `template`, `description`, `metadataBase` based on
  `NEXT_PUBLIC_SITE_URL`, base `openGraph`) inherited by all routes;
  child pages override only the fields they need (`title`,
  `description`, `openGraph.title`, `openGraph.description`).
- `alternates.canonical` is defined on the Home (site root, without
  fragment) and on Portfolio and, on Project Details, derived
  from the `slug` received in `generateMetadata` — never a fixed sample
  value.
- `app/robots.ts` and `app/sitemap.ts` (Next.js Metadata Files API) are
  the source of truth for crawling; `/admin` is always excluded from
  both. `app/sitemap.ts` includes, besides the static routes, one entry
  per real published `Work` (`/portfolio/[slug]`, `lastModified` based
  on `work.updatedAt`), obtained via `getWorks()` (`lib/api/works.ts`).
