@AGENTS.md

## Skills

`.claude/skills/` holds third-party skills (sources in its README): a house set
(frontend-design, review-animations, animation-performance) and an exploration set that runs only
when Allen types its name. They are general advice written for other sites.
Where one conflicts with AGENTS.md or docs/DESIGN.md, this repo wins. The clashes found so far:

- Reduced motion turns journeys and transitions off here (0 s), not "shorter".
- "UI under 300 ms": a flight takes as long as a flight takes; the panel follows the ship.
- New typefaces or palettes: Jersey and `palette.js` are decided.
