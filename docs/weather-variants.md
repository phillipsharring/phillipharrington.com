# Weather image variants

Every intersection the picker looks for: 2 times × 6 skies × 6 temperature/wind
combinations = 72. Checked ones exist (placeholders for now). Drop new ones in
`public/img/weather/` with these exact names, `.webp`, then deploy.

## clear

- [x] `day-clear`
- [ ] `day-clear-cold`
- [ ] `day-clear-hot`
- [ ] `day-clear-windy`
- [ ] `day-clear-cold-windy`
- [ ] `day-clear-hot-windy`
- [x] `night-clear`
- [ ] `night-clear-cold`
- [ ] `night-clear-hot`
- [ ] `night-clear-windy`
- [ ] `night-clear-cold-windy`
- [ ] `night-clear-hot-windy`

## cloudy

- [x] `day-cloudy`
- [ ] `day-cloudy-cold`
- [ ] `day-cloudy-hot`
- [ ] `day-cloudy-windy`
- [ ] `day-cloudy-cold-windy`
- [ ] `day-cloudy-hot-windy`
- [x] `night-cloudy`
- [ ] `night-cloudy-cold`
- [ ] `night-cloudy-hot`
- [ ] `night-cloudy-windy`
- [ ] `night-cloudy-cold-windy`
- [ ] `night-cloudy-hot-windy`

## rain

- [x] `day-rain`
- [ ] `day-rain-cold`
- [ ] `day-rain-hot`
- [ ] `day-rain-windy`
- [ ] `day-rain-cold-windy`
- [ ] `day-rain-hot-windy`
- [x] `night-rain`
- [ ] `night-rain-cold`
- [ ] `night-rain-hot`
- [ ] `night-rain-windy`
- [ ] `night-rain-cold-windy`
- [ ] `night-rain-hot-windy`

## storm

- [x] `day-storm`
- [ ] `day-storm-cold`
- [ ] `day-storm-hot`
- [ ] `day-storm-windy`
- [ ] `day-storm-cold-windy`
- [ ] `day-storm-hot-windy`
- [x] `night-storm`
- [ ] `night-storm-cold`
- [ ] `night-storm-hot`
- [ ] `night-storm-windy`
- [ ] `night-storm-cold-windy`
- [ ] `night-storm-hot-windy`

## snow

- [x] `day-snow`
- [ ] `day-snow-cold`
- [ ] `day-snow-hot` (unlikely)
- [ ] `day-snow-windy`
- [ ] `day-snow-cold-windy`
- [ ] `day-snow-hot-windy` (unlikely)
- [x] `night-snow`
- [ ] `night-snow-cold`
- [ ] `night-snow-hot` (unlikely)
- [ ] `night-snow-windy`
- [ ] `night-snow-cold-windy`
- [ ] `night-snow-hot-windy` (unlikely)

## fog

- [x] `day-fog`
- [ ] `day-fog-cold`
- [ ] `day-fog-hot`
- [ ] `day-fog-windy` (unlikely)
- [ ] `day-fog-cold-windy` (unlikely)
- [ ] `day-fog-hot-windy` (unlikely)
- [x] `night-fog`
- [ ] `night-fog-cold`
- [ ] `night-fog-hot`
- [ ] `night-fog-windy` (unlikely)
- [ ] `night-fog-cold-windy` (unlikely)
- [ ] `night-fog-hot-windy` (unlikely)

## Fallbacks (optional)

Used only when no day/night version matches: the sky on its own and its
temperature/wind versions (`snow`, `snow-cold`, `snow-cold-windy`, ...), then
`day` or `night`, then `default` (exists).
