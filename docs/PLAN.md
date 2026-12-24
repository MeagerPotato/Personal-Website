# What has been decided

The plan of the first site (2026-09 to 2026-11) is in this file's history. What still holds:

| Decision | |
| --- | --- |
| The idea | A galaxy: suns are passions, planets are projects, moons are sub-projects. Fly freely, or go straight there from the map, the menu or a link |
| Who it is for | Recruiters and admissions first, then developers, then friends |
| Name | "Allen" everywhere; the full name on the resume page and its PDF only |
| Words | High signal, no filler (Allen, 2026-12-24) |
| Privacy | One public address, `allen@allenkh.com`. No phone number, no other address, no teammates' names. `tests/privacy.test.ts` looks through the whole repository |
| Facts | Only what Allen has confirmed. Hackathons @ Berkeley: Logistics Director 2026, Logistics Lead 2027. Corgi: 5th of more than 1,000 (2026-12-23) |
| Hosting | Cloudflare Workers static assets; Allen owns the dashboard and DNS. `days2meet.allenkh.com` and `fishai.allenkh.com` must never be disturbed |
| The blog and the journal | Sites of their own, under `sites/` ([plan](../sites/docs/PLAN.md)) |
| Download | 250 KiB for a first visit, gzip |
| Speed | 60 frames a second; a slower machine gets larger pixels, not fewer frames |

**2026-12-23, the rebuild.** Allen asked for an entirely new site: still a galaxy, new art, "10000x more
visually stunning and visually cohesive". No three.js; a WebGL 2 engine of its own. His notes while it was
made became the rules in [DESIGN.md](DESIGN.md): real 3D, subtle landmarks all over the globe, no static, as
sharp as the screen, hands answered at once.

**2026-12-24.** Sound in three steps; suns as detailed as planets; Fish Onboarding removed; DECLARE, a fish
tournament planned for 2027, in place of Fish Online.
