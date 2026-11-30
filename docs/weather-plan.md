# The weather image

`/img/weather.webp` is always the picture for the weather in Smithfield right
now. Where it goes on the site is still open. (After Dunstan Orchard's 1976design
header: ninety versions of one view, by weather and time of day.)

## How it works

- Every 10 minutes, a Lambda (`cloud/weather/`) reads the latest observation
  from the NWS station at the Smithfield airport (KJNX). That station reports
  about every 20 minutes, so the picture trails the airport, not the Lambda.
- It sorts the observation into four dimensions and picks the most specific
  image that exists in `img/weather/`.
- It copies that image to `img/weather.webp` and writes `img/weather.json`
  (what it picked, why, and alt text). Both carry a 5-minute cache, so
  CloudFront and browsers keep up with no invalidations.
- It writes nothing when nothing changed. A stale or missing observation leaves
  the old picture up.
- `deploy.sh` leaves those two files alone; everything in `public/img/weather/`
  ships with the normal deploy.

## The dimensions

| Dimension | Values | From |
|---|---|---|
| season | `summer` (spring too, for now), `fall` (from Sep 22), `winter` (from Dec 21, to Mar 20) | the date in Smithfield |
| time | `day`, `night` | the NWS icon, else 6am to 6pm local |
| sky | `clear`, `cloudy`, `rain`, `storm`, `snow`, `fog` | the NWS icon code, else the description |
| temp | `cold` (under 40°F), `hot` (over 85°F), `hotter` (over 90°F), `hottest` (over 95°F); mild is left out | temperature |
| wind | `windy` (20 mph, or gusts of 30), `gale` (30 mph, or gusts of 40; sticks until calm); calm is left out | wind and gusts |

The season is a folder; the rest join with hyphens: `fall/day-clear`,
`winter/night-rain`, `summer/day-clear-hot-windy`. Every intersection has a
name: 2 × 6 × 3 × 2 = 72 at most per season, some unlikely (`day-snow-hot`).
Pictures that look the same in any season (snow, christmas, default) sit in
`img/weather/` itself.

## Falling back

Most specific first, in this season's folder, then the same list in
`img/weather/`; the first one that exists wins:

1. `night-snow-cold-windy` (everything)
2. `night-snow-cold` (no wind)
3. `night-snow-windy` (no temperature)
4. `night-snow`
5. `snow-cold-windy`, `snow-cold`, `snow` (any time of day)
6. `night`
7. `default`

So add intersections whenever you like: drop `fall/day-rain-cold.webp` into
`public/img/weather/`, deploy, and the next cold rainy fall day uses it.
Nothing else changes. Winter has no windy pictures on purpose: a bare tree
doesn't blow, so they fall back to the calm ones.

## The images

- `public/img/weather/<season>/<name>.webp` (and the shared
  `public/img/weather/<name>.webp`), all 2172×724, built by
  `make weather-images` from the layers in `art/weather/` (not deployed). The
  list, and what each word means in the picture, is in
  `docs/weather-variants.md`.
- Alternates: `<name>.<something>.webp` is another picture for `<name>`; the
  picker takes turns between them by the hour (the dogs, the raked leaves).
  The dogs stay in under 40°F: `.dogs` alternates are skipped.
- The moon: on clear nights the Lambda lays this phase of the moon (cut from
  `img/weather/moon-strip.png`) on the picture and keeps the result in
  `img/weather/moon/`, made once each. Details in `docs/weather-variants.md`.
  It's the one thing the Lambda draws, so it bundles sharp
  (`deploy/weather-zip.sh`) and runs with 512 MB.
- Later, the way Orchard's grew: dawn and dusk, something that moves every
  other day (his sheep).

## Setting it up (once)

First, `ops-admin` needs the weather permissions. It's scoped resource by
resource (the comments Lambda's actions only cover the comments function), so
attach `deploy/iam/phillipharrington-provisioning-weather-policy.json` to the
`ops-admin` role, from an identity that can edit IAM (`user-manager` can't).

Then, with a live ops MFA session (`aws sts get-caller-identity --profile ops`):

1. `WEATHER_USER_AGENT='...' make provision-weather`: role, Lambda, schedule.
   NWS asks automated clients to identify themselves; the default names no one.
2. `make deploy`: uploads `public/img/weather/*` and the deploy.sh change.
3. `make weather-now`: runs it once and prints what it picked.

Then `https://phillipharrington.com/img/weather.webp` works.

## Day to day

- New or replaced images: `make deploy`. A replaced image (same name, new
  bytes) gets picked up on the next run.
- Code changes: `make weather-test`, then `make deploy-weather` (ops session).
- What's up right now: `/img/weather.json`.
