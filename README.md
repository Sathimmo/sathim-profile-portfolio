# Mork Sathim — Portfolio

Next.js 16 / React 19 portfolio site.

## Getting Started

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # production build
npm run start   # serve the production build
npm run lint    # eslint (flat config)
```

> `next lint` was removed in Next 16 — the `lint` script calls `eslint` directly
> and the config lives in `eslint.config.mjs` (ESLint 9 flat config).

## Motion system

See `components/ui/Reveal.tsx` (scroll reveal) and `components/ui/Panel.tsx`
(control panel shape + 3D tilt). Pointer effects write CSS custom properties
instead of React state, so they never re-render. Every effect is disabled under
`prefers-reduced-motion`, read via `lib/usePrefersReducedMotion.ts`.

All text is rendered visible in the HTML. `Reveal` only hides elements that are
still below the fold once JavaScript runs, so the page reads fine without it.

## Space background

`components/space/SpaceBackground.tsx` loads one React Three Fiber canvas
(`Scene3D.tsx`) behind the page, after the text: when the page is idle, or on
phones at the first touch or scroll. Everything 3D is made in code; there are no
model or texture files.

| File | Job |
| --- | --- |
| `lib/space/models/ship.ts`, `robot.ts` | the two models, with moving parts driven by a pose |
| `lib/space/models/shapes.ts`, `surface.ts`, `flame.ts` | geometry helpers, hull textures, engine fire |
| `lib/space/studio.ts`, `glow.ts` | lights and reflections; bloom for glowing parts only |
| `lib/space/stage.ts` | the director: where both are and what they do |
| `lib/space/hunt.ts`, `models/meteor.ts` | meteors the ship shoots while the visitor scrolls, down or up (1200px and wider) |
| `lib/space/crew.ts` | puts the models where the stage wants them |

The camera keeps one unit equal to one CSS pixel, so the stage works in viewport
pixels and reads the page through attributes:

| Attribute | Set on | Meaning |
| --- | --- | --- |
| `data-dock="ship"`, `"robot"`, `"robot-end"` | empty boxes in the hero and Contact | where they stop, and how big they are |
| `data-landing` | box below Contact | the landing platform |
| `data-card` | every card | the robot can point at it (`data-card="mail"` comes first, then it waves) |
| `data-waypoint` | timeline entries | lights up (`data-lit`) when the ship arrives |

It sets `data-pointed` on the card the robot points at and `data-landed` on
`<html>`; `app/globals.css` does the rest. The `.deck` class keeps the lanes
beside the content empty: both lanes from 1200px, only the robot's from 768px,
and none on phones, where both appear only in the hero and at Contact.

With reduced motion, no WebGL or no JavaScript, `public/images/ship.webp` and
`robot.webp` (pictures of the same models) take their places.

## Security

### Response headers

Set in `next.config.mjs` and applied to every route:

| Header | Value |
| --- | --- |
| `Content-Security-Policy` | see below |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` (production only) |
| `X-Frame-Options` | `DENY` |
| `X-Content-Type-Options` | `nosniff` |
| `X-XSS-Protection` | `0` (disables the legacy auditor, per current guidance) |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | camera, microphone, geolocation, payment, USB, sensors all denied |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Cross-Origin-Resource-Policy` | `same-origin` |
| `X-DNS-Prefetch-Control` | `off` |

`poweredByHeader` is disabled so the framework version isn't advertised.

**These headers require a Next.js server** (`next start`, Vercel, or any Node
host). They are ignored by `output: 'export'` and by static hosts such as
GitHub Pages — those need the equivalent policy configured at the CDN/host.

### Content Security Policy

```
default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self';
object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';
frame-src 'none'; manifest-src 'self'; worker-src 'self' blob:; upgrade-insecure-requests
```

Known weakness: `script-src` includes `'unsafe-inline'`. This page is
statically prerendered, and Next.js inlines its hydration payload as a
`<script>`, so without `'unsafe-inline'` the page will not hydrate. Removing it
requires minting a per-request nonce in `middleware.ts` and reading it via
`headers()`, which forces the route to render dynamically — a real tradeoff
against static delivery for a site with no user input, no forms, no
authentication and no third-party scripts.

`style-src` needs `'unsafe-inline'` because the motion system sets inline
style attributes (pointer/tilt/stagger values as CSS custom properties).

Fonts are self-hosted by `next/font` at build time, so no external origin is
needed. `'unsafe-eval'` and `ws:` are added in development only, for React
Refresh and HMR.

### Image optimization

`dangerouslyAllowSVG` is explicitly **off**. SVGs can carry script, and the
Next.js image optimizer has had RCE advisories involving SVG handling. The site
ships one JPEG and two WebP files of its own, so there is no reason to enable it.

`remotePatterns` is empty, so the optimizer will not fetch arbitrary remote
hosts — this closes the SSRF and DoS surface on the image endpoint. Optimizer
responses are additionally served with `Content-Disposition: attachment` and
their own sandboxed CSP.

### Dependencies

Production dependencies report **0 known vulnerabilities** (`npm audit --omit=dev`).

Next.js was upgraded 14.2.0 → 16.4.6 (with React 18 → 19). The entire Next 14
line is affected by unpatched critical advisories, including RCE in the image
optimization API; the fixes only exist in 16.x.

Residual, accepted: a moderate ReDoS in `minimatch`, reached only through
`@typescript-eslint` via `eslint-config-next`. It is dev-only linter tooling,
is never shipped to visitors, and cannot be resolved without downgrading or
replacing the Next ESLint config. Re-check with `npm audit --omit=dev` before
each deploy.

### Other notes

- All external links use `rel="noopener noreferrer"` with `target="_blank"`.
- No secrets are tracked in git; `.env*.local` and `*.pem` are gitignored.
- There is no user input, form, database, API route, middleware or Server
  Action in this app — the server-side attack surface is essentially the static
  file handler and the image optimizer.
