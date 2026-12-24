# Runbook: after a deploy

Merging to `main` deploys within a few minutes. The unit and browser tests cover the rest; this is what only
the live site can show.

1. `curl -sI https://allenkh.com/`: 200, a `content-security-policy`, `strict-transport-security` with **no**
   `includeSubDomains`. `/nope/` is a 404, and an address in `public/_redirects` answers 301.
2. The live page's script (`/app/<hash>/app.js`, in the boot script) is the one `npm run build` makes from `main`.
3. A page opened on a desktop and a phone size: the galaxy draws, the console is empty, the resume PDF opens.
4. `days2meet.allenkh.com` and `fishai.allenkh.com` still answer 200 from Vercel.

By hand, once in a while, on a real phone: fly, land, open a landmark, turn the phone, come back from another
app. A screen reader through the resume. A link preview of the home page.
