// Made by tools/content.mjs from the site's content. Do not edit by hand.
export const PAGES = {
  hackathons: {
    id: 'hackathons',
    kind: 'system',
    title: 'Hackathons',
    summary: 'Things built against the clock, and the events I help run.',
    parts: [
      {
        id: '',
        title: '',
        html: "<p>A hackathon is a deadline with snacks. I have competed in two: HackGT 13, where my team took on the NSA's HEARSAY challenge, and the Corgi Hackathon at Y Combinator's Startup School. The third I help organize: Cal Hacks 13.0, with Hackathons @ Berkeley.</p>",
      },
    ],
  },
  hardware: {
    id: 'hardware',
    kind: 'system',
    title: 'Hardware',
    summary: 'Rockets that come back in one piece, and robots that know where they are.',
    parts: [
      {
        id: '',
        title: '',
        html: '<p>Things I build out of parts: a staged-recovery rocket, the American Rocketry Challenge team I founded, and a VEX program whose robots had to work out for themselves where they were.</p>',
      },
    ],
  },
  research: {
    id: 'research',
    kind: 'system',
    title: 'Research',
    summary: 'Questions I want to answer with data. Planned, for now.',
    parts: [
      {
        id: '',
        title: '',
        html: '<p>Where a project starts from a question instead of a product. Nothing here has started yet: sports analysis comes first, with a Kalshi project under it.</p>',
      },
    ],
  },
  software: {
    id: 'software',
    kind: 'system',
    title: 'Software',
    summary: 'Software I wrote, then interrogated to find out whether it actually works.',
    parts: [
      {
        id: '',
        title: '',
        html: "<p>Everything orbiting this sun is software: things I built, and in CyberPatriot's case, systems I defended. I like making the thing. I like finding out whether it really works even more: with tests, with simulations, and in one case with twelve LaTeX papers.</p>",
      },
    ],
  },
  'cal-hacks-13': {
    id: 'cal-hacks-13',
    kind: 'project',
    title: 'Cal Hacks 13.0',
    summary:
      "Berkeley's hackathon, October 23 to 25, 2026, for more than 3,000 attendees, seen from the organizing side: I planned its catering and hacker buses.",
    system: 'hackathons',
    status: 'Completed',
    when: 'Oct 2026',
    role: 'Logistics, for Hackathons @ Berkeley',
    links: [],
    parts: [
      {
        id: '',
        title: '',
        html: '<p>I worked on it as logistics director at <a href="#hackathons-at-berkeley">Hackathons @ Berkeley</a>, the student team that runs it: if the food arrived and the buses showed up, my part went well.</p>',
      },
    ],
  },
  'canadian-fish-demo': {
    id: 'canadian-fish-demo',
    kind: 'project',
    title: 'Canadian Fish',
    summary:
      'Play the six-player card game Literature in the browser, with live rooms, bots that deduce instead of guess, and practice drills.',
    system: 'software',
    status: 'Shipped',
    when: 'Aug 2026',
    role: 'Solo: game engine, server, client',
    stack: [
      'TypeScript',
      'React',
      'Vite',
      'Supabase Realtime',
      'Vercel Functions',
      'Playwright',
      'Vitest',
    ],
    links: [['Code on GitHub', 'https://github.com/MeagerPotato/Canadian-Fish-Demo']],
    parts: [
      {
        id: '',
        title: '',
        html: "<p>The place to actually play. Someone opens a table, hands out a six-letter room code, and six people are playing Literature in their browsers. No accounts, and nothing persists past the room. Its moons are the rest of the family: FishAI's bots and lab, the onboarding guide, and Fish Online, still to come: a home for the game beyond a single room code.</p><ul><li><strong>The server is the referee.</strong> The game logic that counts runs in serverless functions, and state reaches the six seats over Supabase Realtime.</li><li><strong>Bots that deduce.</strong> Empty seats go to deterministic inference bots, which work out what every public ask and answer proves rather than guessing.</li><li><strong>Practice drills.</strong> A drill suite for the skills the game rewards, for when five friends are not available.</li><li><strong>Phone first.</strong> It is built for a table of people holding phones, because that is who plays.</li></ul><p>This is the 48-card game: the four 8s are removed, leaving eight half-suits of six. The engine is covered by unit tests and fuzz tests, with Playwright for the browser.</p>",
      },
    ],
  },
  corgi: {
    id: 'corgi',
    kind: 'project',
    title: 'Corgi Hackathon',
    summary:
      "RunItBack, built in twelve hours at the Corgi Hackathon at Y Combinator's Startup School, placed 5th of more than 1,000. The write-up is coming.",
    system: 'hackathons',
    status: 'Completed',
    links: [],
    parts: [
      {
        id: '',
        title: '',
        html: "<p>At the Corgi Hackathon during Y Combinator's Startup School in 2026 I built RunItBack in twelve hours: it turns a single photo into an interactive 3D environment for dementia reminiscence therapy, and it placed 5th of more than 1,000 competitors. The full write-up is on its way.</p>",
      },
    ],
  },
  cyberpatriot: {
    id: 'cyberpatriot',
    kind: 'project',
    title: 'CyberPatriot',
    summary:
      "Four years of the national youth cyber defense competition as my team's Windows specialist, second at the National Finals twice, and a Windows instructor.",
    system: 'software',
    status: 'Completed',
    when: 'Aug 2022 to May 2026',
    role: 'Competitor (Windows specialist) and Windows instructor',
    links: [],
    parts: [
      {
        id: '',
        title: '',
        html: "<p>CyberPatriot hands each team a set of deliberately broken computers and a clock. Find the vulnerabilities, close them, and do not break the services the scenario needs.</p><p>I competed all four years as my team's Microsoft Windows specialist. We placed second at the National Finals twice, in 2025 and 2026 (CyberPatriot 17 had 1,406 teams), and first in the Cisco Networking Challenge both years.</p><p>From 2024 to 2026 I also taught it, as a Windows instructor for middle and high school students in Troy High School's CyberPatriot program. Along the way I earned the GIAC GFACT certification.</p>",
      },
    ],
  },
  days2meet: {
    id: 'days2meet',
    kind: 'project',
    title: 'Days2Meet',
    summary:
      'A group availability poll in the spirit of When2meet, plus a dates-only mode for the plans where hours are meaningless.',
    system: 'software',
    status: 'Shipped',
    when: 'Aug 2026',
    role: 'Solo: product, frontend, backend, security',
    stack: ['Next.js', 'React', 'TypeScript', 'Tailwind CSS', 'Supabase Postgres', 'Vercel'],
    links: [
      ['Open it', 'https://days2meet.allenkh.com'],
      ['Code on GitHub', 'https://github.com/MeagerPotato/days2meet'],
    ],
    parts: [
      {
        id: '',
        title: '',
        html: '<p>When2meet answers "what time on Tuesday?". It cannot answer "which weekend in October?". Days2Meet is the same idea, a link you send to a group and a heat map that shows when everyone is free, with one addition that matters: you choose a <strong>mode</strong> when you create the event.</p><ul><li><strong>Dates &amp; times</strong> is the classic grid: a date range, a daily time window, painted by dragging.</li><li><strong>Dates only</strong> is a month calendar where people mark whole days. No times, no time zones. It is the mode for winter break, a trip window, or that weekend in October.</li></ul>',
      },
      {
        id: 'the-details-that-make-it-usable',
        title: 'The details that make it usable',
        html: '<ul><li><strong>No accounts.</strong> Respondents type a name and start marking. A password is optional for them, and only stops other people editing their answer.</li><li><strong>Painting that works on a phone.</strong> Press and hold to paint, so an ordinary swipe still scrolls.</li><li><strong>An Event Planner who can change their mind.</strong> The creator can move the dates, change the time window, close responses, and export the roster as CSV. Moving dates remaps the answers people already gave, with a live count of how many marks would be dropped.</li><li><strong>No polling.</strong> Answers load with the page and refresh when you ask, not every five seconds.</li></ul>',
      },
      {
        id: 'security-on-purpose',
        title: 'Security, on purpose',
        html: '<p>A scheduling poll collects names and sometimes email addresses, so I treated it like something worth attacking. Row-level security is enabled with zero policies, so only the server can touch the data. Sessions are HMAC-signed cookies, passwords are hashed with scrypt, sign-in is throttled, the CSV export guards against formula injection, and old events are deleted on a schedule. I wrote up an audit before launch, and the app never sends email: addresses exist only so the Event Planner can see them.</p>',
      },
    ],
  },
  'fish-onboarding': {
    id: 'fish-onboarding',
    kind: 'project',
    title: 'Fish Onboarding',
    summary:
      'Learn the card game Literature in about four minutes, in a scripted teaching game where you have to make the key moves yourself.',
    system: 'software',
    parent: 'canadian-fish-demo',
    status: 'Shipped',
    when: 'Aug 2026',
    role: 'Solo: rules engine, teaching script, components, design',
    stack: ['TypeScript', 'React', 'Vite', 'Vitest', 'CSS'],
    links: [
      ['Open it', 'https://fish-onboarding.vercel.app'],
      ['Code on GitHub', 'https://github.com/MeagerPotato/Fish-Onboarding'],
    ],
    parts: [
      {
        id: '',
        title: '',
        html: '<p>The fastest way to learn Literature is to have someone explain it across a table. This guide competes with that person. It is a scripted teaching game: eight steps, two checkpoints where you have to make the move yourself, and 448 words in total. A longer version lost its testers, so this one is short on purpose, and everything else a table asks about lives on a printable cheat sheet at the end.</p><p>Most people reach it by scanning a QR code at the table, so it is phone-first and completely self-contained: no accounts, no backend, no network requests once it has loaded. The whole thing is 82 KB gzipped against a 98 KB budget, with no webfont and no images. (Three.js was measured for this one, and rejected. This website is where it got its revenge.)</p>',
      },
      {
        id: 'nothing-is-hand-waved',
        title: 'Nothing is hand-waved',
        html: '<p>Every step replays a real game action through the same pure rules engine, starting from a fixed 54-card deal. If the text says "this hits and you keep the turn", the engine produced that hit, and the tests fail the build if it ever stops doing so. Both checkpoints can be solved by deduction from the public log alone, which is why the deal is hand-authored: a checkpoint you can only guess at teaches guessing.</p>',
      },
      {
        id: 'colour-never-carries-meaning-alone',
        title: 'Colour never carries meaning alone',
        html: '<p>Team is carried by corner radius, suit by glyph, state by border style. The interface survives greyscale, and that is checked by measurement rather than by eye.</p>',
      },
    ],
  },
  'fish-online': {
    id: 'fish-online',
    kind: 'project',
    title: 'Fish Online',
    summary:
      'Planned: a website for playing Canadian Fish online, the step after the demo. Nothing is built yet.',
    system: 'software',
    parent: 'canadian-fish-demo',
    status: 'Planned',
    links: [],
    parts: [
      {
        id: '',
        title: '',
        html: '<p>A home for playing Canadian Fish online, beyond a single room code. Planned: nothing is built yet.</p>',
      },
    ],
  },
  fishai: {
    id: 'fishai',
    kind: 'project',
    title: 'FishAI',
    summary:
      'Bots for Canadian Fish, a six-player card game of hidden information, and the simulation lab that measures whether they are any good.',
    system: 'software',
    parent: 'canadian-fish-demo',
    flagship: true,
    status: 'In progress',
    when: 'Aug 2026',
    role: 'Solo: rules engine, bots, lab, papers, site',
    stack: ['TypeScript', 'React', 'Vite', 'Vitest', 'Supabase', 'Rust', 'Python', 'LaTeX'],
    links: [
      ['Open it', 'https://fishai.allenkh.com'],
      ['Code on GitHub', 'https://github.com/MeagerPotato/FishAI'],
    ],
    parts: [
      {
        id: '',
        title: '',
        html: '<p>Canadian Fish (also called Literature) is a six-player team card game in which you only ever see your own hand. You win sets by asking opponents for exact cards, and by declaring a set once your team, between you, knows where all six of its cards are. It is a game of inference: every question leaks information, including the ones that miss.</p><p>FishAI is my attempt to play it well with software. It is three things in one repository: a rules engine, a family of bots, and a lab that measures them.</p>',
      },
      {
        id: 'the-bots',
        title: 'The bots',
        html: "<dl><dt><strong>Bass</strong></dt><dd>frozen at v2.0. Nine play styles over one shared inference engine, then an adaptive layer that classifies each seat and best-responds</dd><dt><strong>Monet</strong></dt><dd>current, v1.0 (September 2026). Asks with a small network that imitates a stronger bot's choice, which a second network, trained on what actually wins, can overrule</dd><dt><strong>ATHENA</strong></dt><dd>next. Learns its own play from game outcomes, from scratch</dd></dl><p>Underneath every bot is the same job: track, for every card, which seats could still be holding it, and tighten those constraints with every public ask and answer. Bots only ever see the public view from their own seat, and a test enforces it, so none of them can cheat by accident.</p>",
      },
      {
        id: 'what-the-lab-found',
        title: 'What the lab found',
        html: "<ul><li><strong>Monet v1.0 beats the reference bot.</strong> Against SESTINA v1.0, a third-party bot running in someone else's engine, it won 58.38% of 14,400 games across twelve fresh seeds. Its worst seed was 56.58%. The acceptance test was registered before the games were played.</li><li><strong>Where it started.</strong> The previous line, Bass v2.0, won 27.08% of 7,200 games against the same opponent.</li><li><strong>Why Bass lost.</strong> Not accuracy: it declared sets correctly 98.42% of the time, against SESTINA's 98.46%. It was slow. Bass needed 9.30 events to prove a set that SESTINA proved in 2.92.</li><li><strong>Is there a best play style?</strong> On Bass's nine-style roster, yes. One style dominates, so the clever adaptive layer converges to it and only pays for its warm-up.</li></ul>",
      },
      {
        id: 'how-it-is-built',
        title: 'How it is built',
        html: '<p>The rules engine is pure, deterministic TypeScript with no runtime dependencies, and it plays two rule sets: the 54-card US student dialect and the 48-card baseline. The lab replays duplicate deals, so the luck of the deal cancels out, then analyses the results (Nash, α-Rank, exploitability).</p><p>On the site you can take a seat against five bots, watch replays, run simulations in your browser, and read the twelve papers, each with its PDF and its LaTeX source.</p>',
      },
    ],
  },
  'hackathons-at-berkeley': {
    id: 'hackathons-at-berkeley',
    kind: 'project',
    title: 'Hackathons @ Berkeley',
    summary:
      'Logistics for the student team behind Cal Hacks: catering and hacker buses for 3,000+ attendees, and merchandise from vendor quotes to delivery.',
    system: 'hackathons',
    status: 'In progress',
    when: 'Sep 2026',
    role: 'Logistics Director 2026, Logistics Lead 2027',
    links: [],
    parts: [
      {
        id: '',
        title: '',
        html: '<p>Hackathons @ Berkeley is the student team that runs Cal Hacks. As its logistics director for 2026 and its logistics lead for 2027 I handle the parts of a hackathon nobody notices until they go wrong: the catering for <a href="#cal-hacks-13">Cal Hacks 13.0</a> and its more than 3,000 attendees, the hacker buses that bring them, and the event\'s merchandise, sourced end to end from vendor quotes to delivery.</p>',
      },
    ],
  },
  'hackgt-13': {
    id: 'hackgt-13',
    kind: 'project',
    title: 'HackGT 13',
    summary:
      "HEARSAY, team dh squad's entry to the NSA challenge at HackGT 13, which scores how likely a voice clip is synthetic and shows the evidence.",
    system: 'hackathons',
    status: 'Shipped',
    when: 'Sep 2026',
    role: 'Hacker',
    stack: ['Python', 'Hugging Face Transformers', 'ONNX', 'LightGBM', 'ffmpeg', 'Docker'],
    links: [['Code on GitHub', 'https://github.com/MeagerPotato/hearsay-dh-squad']],
    parts: [
      {
        id: '',
        title: '',
        html: '<p>At HackGT 13 my team, dh squad, took on the NSA\'s HEARSAY challenge: 1,671 audio clips, and for each one a single number, the probability that the voice in it is synthetic. Most of the judging was a cost metric that makes a false alarm four times as expensive as a miss, so the job is less "catch the fakes" than "never accuse a real voice".</p>',
      },
      {
        id: 'read-the-data-before-training-anything',
        title: 'Read the data before training anything',
        html: "<p>The organizers supplied a large synthetic-speech dataset, so the obvious move was to train on it. We looked at the test clips first. Their sentences were VCTK prompts, the source of the ASVspoof 2019 benchmark, not the supplied data. Almost all of their lengths were exact multiples of one audio library's hop size, which let us rebuild the organizers' preprocessing step by step. And they were about 17 dB noisier than that benchmark. Noise, not unfamiliar attacks, turned out to be what broke the published detectors, and that one measurement shaped everything after it. (We also found that the scorer we were given read the scores the wrong way round, and told the organizers.)</p>",
      },
      {
        id: 'four-detectors-and-sixteen-experts',
        title: 'Four detectors and sixteen experts',
        html: "<p>The score fuses four deep anti-spoofing detectors: two published XLS-R models, a copy of one of them with its back end re-trained by us on noise-matched audio, and a small classifier we trained on WavLM-Large features. Alongside the number, every clip gets a forensic report drawn from 16 experts (pitch, pauses and breaths, spectral dynamics, reverberation, compression traces, splices, speaker identity, the spoken text), and a rule-based router decides which of them a clip needs and logs why.</p><p>On benchmark audio matched to the test set's noise, the fusion reached a cross-validated minDCF (a cost: lower is better) of 0.076 on attack types it had seen and 0.153 on synthesis families none of its parts was trained on, against 0.140 and 0.179 for the best-known published detector under the same noise.</p>",
      },
    ],
  },
  kalshi: {
    id: 'kalshi',
    kind: 'project',
    title: 'Kalshi',
    summary: 'Planned: a Kalshi project that grows out of the sports analysis research.',
    system: 'research',
    parent: 'sports-analysis',
    status: 'Planned',
    links: [],
    parts: [
      {
        id: '',
        title: '',
        html: '<p>A Kalshi project, under <a href="#sports-analysis">Sports Analysis</a> because it grows out of that research. Nothing has started yet.</p>',
      },
    ],
  },
  'model-rocketry': {
    id: 'model-rocketry',
    kind: 'project',
    title: 'Model Rocketry',
    summary:
      'A staged-recovery rocket taken through eleven design iterations to a 3,200 ft flight, and the American Rocketry Challenge team I founded and captained.',
    system: 'hardware',
    status: 'Completed',
    when: 'Jul 2023 to May 2026',
    role: 'ARC team founder and captain; rocket designer',
    stack: ['OpenRocket', 'CAD'],
    links: [],
    parts: [
      {
        id: '',
        title: '',
        html: '<p>I like rockets that come back.</p>',
      },
      {
        id: 'summer-2024',
        title: 'Summer 2024',
        html: '<p>In the summer of 2024 I was an engineer intern with the Air Force Research Laboratory in Albuquerque, working as a workshop and museum assistant at Explora Science Center and Kirtland Air Force Base. As a personal project alongside it I designed, built and tested a staged-recovery rocket through eleven design iterations. It reached 3,200 feet on its barometric altimeter and came back under its parachute. The internship itself was the machining workshop and museum design: researching and building prototypes with FDM and resin printers, laser cutting, and a CNC lathe and mill.</p>',
      },
      {
        id: 'american-rocketry-challenge',
        title: 'American Rocketry Challenge',
        html: '<p>In high school I founded and captained our American Rocketry Challenge team, and raised $2,000 from business sponsors to fund it.</p>',
      },
    ],
  },
  robotics: {
    id: 'robotics',
    kind: 'project',
    title: 'Robotics',
    summary:
      "My high school's first VEX team, which I co-founded and programmed, grown from 11 members to 14 teams and 90+, with 4 VEX Worlds qualifications.",
    system: 'hardware',
    status: 'Completed',
    when: 'Jul 2023 to May 2026',
    role: 'Co-founder and lead programmer',
    stack: ['C++'],
    links: [],
    parts: [
      {
        id: '',
        title: '',
        html: "<p>In 2023 I co-founded my high school's first VEX team, eleven of us, and became its lead programmer.</p>",
      },
      {
        id: 'knowing-where-you-are',
        title: 'Knowing where you are',
        html: '<p>A robot on a competition field spends the start of every match on its own, with no one to steer it. I wrote the navigation in C++: calculus-based odometry and sensor fusion to track where the robot is, motion profiling to get it somewhere smoothly, and Monte Carlo localization to correct itself when the wheels slip.</p>',
      },
      {
        id: 'growing-a-program',
        title: 'Growing a program',
        html: '<p>The one team became three, with 27 members, in 2024, then seven teams and more than 40 members in 2025, along with a robotics summer camp for more than 50 students. As of 2026 the program has fourteen teams and more than 90 members.</p><p>Across the program: four VEX Worlds qualifications, National Division Finalist twice, three California R4 States qualifications, three JROTC Nationals with two JROTC National Division Finals, and National Build, Create and Inspire Awards.</p>',
      },
    ],
  },
  'sports-analysis': {
    id: 'sports-analysis',
    kind: 'project',
    title: 'Sports Analysis',
    summary: 'Planned: research in sports analysis. This page fills in when the work starts.',
    system: 'research',
    status: 'Planned',
    links: [],
    parts: [
      {
        id: '',
        title: '',
        html: '<p>Research in sports analysis, with a <a href="#kalshi">Kalshi</a> project under it. Nothing has started yet.</p>',
      },
    ],
  },
  about: {
    id: 'about',
    kind: 'page',
    title: 'About me',
    summary: '',
    parts: [
      {
        id: '',
        title: '',
        html: "<p>I'm Allen, an aerospace engineering student at UC Berkeley (class of 2030). I want to work on autonomous flight, robotics and spacecraft systems, and on the AI that runs them.</p><p>At AFRL I took a staged-recovery rocket through eleven design iterations to a 3,200-foot flight. At Berkeley I'm building an ESP32 telemetry and black-box system on Cal Aero SAE's avionics team, and I ran logistics for Cal Hacks 13.0.</p>",
      },
      {
        id: 'berkeley',
        title: 'Berkeley',
        html: "<p>I'm on Cal Aero SAE's avionics team, where I built a motor test jig that measures thrust to choose the motors for our competition RC plane, and I'm designing an ESP32 telemetry and black-box system that corrects for turbulence through the propellers' power. I'm also logistics director for 2026 and logistics lead for 2027 at <a href=\"#hackathons-at-berkeley\">Hackathons @ Berkeley</a>: catering, hacker buses, and merchandise for <a href=\"#cal-hacks-13\">Cal Hacks 13.0</a>, with more than 3,000 attendees. And since October 2026 I've been a student lab assistant in Prof. Yvette Fisher's lab, a neuroscience lab studying how fruit fly compass neurons recalibrate from what the fly sees: I keep the fly stocks and help with the engineering, from 3D printing and microcontrollers to building rigs.</p>",
      },
      {
        id: 'rockets',
        title: 'Rockets',
        html: '<p>I spent the summer of 2024 as an engineer intern with the Air Force Research Laboratory in Albuquerque, working as a workshop and museum assistant at Explora Science Center and Kirtland Air Force Base on machining, museum design, and prototypes built with FDM and resin printers, laser cutting, and a CNC lathe and mill. On the side I took a <a href="#model-rocketry">staged-recovery rocket</a> through eleven design iterations; it reached 3,200 feet on its barometric altimeter and came back under its parachute. At school I founded and captained an American Rocketry Challenge team.</p>',
      },
      {
        id: 'robots',
        title: 'Robots',
        html: '<p>In 2023 I co-founded my high school\'s first <a href="#robotics">VEX team</a>, eleven of us, and became its lead programmer. I wrote the autonomous navigation in C++: odometry, sensor fusion, motion profiling, and Monte Carlo localization, so the robot could work out where it was and get where it was going. The program grew to seven teams and more than 40 members in 2025, and by 2026 to fourteen teams and more than 90 members. Across the program: four VEX Worlds qualifications, and National Division Finalist twice.</p>',
      },
      {
        id: 'security',
        title: 'Security',
        html: '<p>Four years of <a href="#cyberpatriot">CyberPatriot</a>, as my team\'s Windows specialist: second place at the National Finals twice, in 2025 and 2026, and first place in the Cisco Networking Challenge both years. From 2024 I also taught it, as a Windows instructor for middle and high school students in my school\'s program.</p>',
      },
      {
        id: 'software',
        title: 'Software',
        html: '<p>Most of my software orbits <a href="#software">Software</a>, one of the two suns of <a href="#projects">Projects</a>: <a href="#fishai">FishAI</a>, bots for <a href="#canadian-fish-demo">Canadian Fish</a> (a six-player card game) and the lab that measures them, and <a href="#days2meet">Days2Meet</a>, a scheduling poll for the plans where hours are meaningless. At the <a href="#corgi">Corgi Hackathon</a> during Y Combinator\'s Startup School in 2026 I built RunItBack in twelve hours, a tool that turns a single photo into an interactive 3D environment for dementia reminiscence therapy, and placed 5th of more than 1,000 competitors.</p>',
      },
      {
        id: 'work',
        title: 'Work',
        html: '<p>At Raytheon in the summer of 2025, as a systems engineering intern, I reverse-engineered an Arduino-based robotic system and produced its technical documentation, wiring diagrams, and CAD models, while shadowing the mechanical, electrical, software, and systems teams.</p>',
      },
      {
        id: 'community',
        title: 'Community',
        html: '<p>I founded my school\'s emergency preparedness club: three Teen CERT trainings and two First Aid/BLS trainings, about 150 students certified, more than 300 families reached, and over 2,000 volunteer hours, which earned me a U.S. Congressional Certificate of Recognition.</p><p>The formal version is on the <a href="#resume">resume</a>, and the fastest ways to reach me are on the <a href="#contact">contact</a> page.</p>',
      },
    ],
  },
  contact: {
    id: 'contact',
    kind: 'page',
    title: 'Contact',
    summary: '',
    parts: [
      {
        id: '',
        title: '',
        html: '<p>The comms satellite is always listening. Email is the fastest way to reach me, whether it is about an internship, a project, or a card game that needs a sixth player.</p>',
      },
    ],
  },
  resume: {
    id: 'resume',
    kind: 'page',
    title: 'Allen Hsieh',
    summary: 'Resume',
    parts: [
      {
        id: 'experience',
        title: 'Experience',
        html: '<ol class="cv"><li><h3>Student Lab Assistant</h3><p class="at">Fisher Lab, UC Berkeley, Berkeley, CA<span>Oct 2026 – Present</span></p><ul><li>Maintain fly stocks and provide engineering support (3D printing, microcontrollers, rig building) for a neuroscience lab studying how fruit fly compass neurons recalibrate from visual input.</li></ul></li><li><h3>Logistics Director 2026, Logistics Lead 2027</h3><p class="at">Hackathons @ Berkeley, Berkeley, CA<span>Fall 2026 – Present</span></p><ul><li>Planned catering and hacker buses for Cal Hacks 13.0 (3,000+ attendees); sourced its merchandise from quote to delivery.</li></ul></li><li><h3>Avionics Team Member</h3><p class="at">Cal Aero SAE, Berkeley, CA<span>Fall 2026 – Present</span></p><ul><li>Built a universal motor test jig that measures thrust to choose motors for the competition RC plane.</li><li>Designing an ESP32 telemetry and black-box system for autonomous turbulence correction via propeller power.</li></ul></li><li><h3>Hacker &amp; Attendee</h3><p class="at">Y Combinator Startup School, San Francisco, CA<span>Summer 2026</span></p><ul><li>Attended YC\'s in-person Startup School; placed 5th of 1,000+ at the Corgi Hackathon with RunItBack, built in 12 hours, which turns one photo into a 3D environment for dementia reminiscence therapy.</li></ul></li><li><h3>Systems Engineering Intern</h3><p class="at">Raytheon, Fullerton, CA<span>Summer 2025</span></p><ul><li>Reverse-engineered an Arduino-based robotic system and produced its technical documentation, wiring diagrams, and CAD models.</li><li>Shadowed engineering workflows across the mechanical, electrical, software, and systems departments; attended product development briefings and radar test site visits.</li></ul></li><li><h3>Engineer Intern</h3><p class="at">Air Force Research Laboratory, Albuquerque, NM<span>Jun – Aug 2024</span></p><ul><li>Workshop and museum assistant at Explora Science Center and Kirtland AFB; built prototypes with FDM and resin 3D printing, laser cutting, and lathe and mill CNC machining.</li><li>Personal project: a staged-recovery rocket, taken through 11 design iterations to a 3,200 ft flight and a parachute recovery.</li></ul></li></ol>',
      },
      {
        id: 'education',
        title: 'Education',
        html: '<ol class="cv"><li><h3>University of California, Berkeley</h3><p class="at">B.S. Aerospace Engineering, College of Engineering, Berkeley, CA<span>Expected May 2030</span></p></li><li><h3>Troy High School</h3><p class="at">Troy Tech Magnet Program, Fullerton, CA<span>May 2026</span></p></li></ol>',
      },
      {
        id: 'leadership',
        title: 'Leadership',
        html: '<ol class="cv"><li><h3>Competitor &amp; Windows Instructor</h3><p class="at">AFA CyberPatriot<span>Aug 2022 – May 2026</span></p><ul><li>Four-year competitor as the team\'s Microsoft Windows OS specialist; 2x National Finals 2nd place (1,406 teams in CyberPatriot 17) and 2x Cisco Networking Challenge 1st place (2025, 2026).</li><li>Taught middle and high school students as a Windows instructor for Troy High School\'s CyberPatriot program (2024 – 2026).</li></ul></li><li><h3>Co-Founder &amp; Lead Programmer</h3><p class="at">Troy VEX Robotics<span>Jul 2023 – May 2026</span></p><ul><li>Co-founded the school\'s first VEX team with 11 members in 2023; grew it to 7 teams and 40+ members in 2025 and 14 teams and 90+ in 2026; ran a robotics camp for 50+ students.</li><li>Programmed autonomous navigation in C++ using sensor fusion, odometry, motion profiling, and Monte Carlo algorithms.</li></ul></li><li><h3>Founder &amp; President</h3><p class="at">Troy Preparedness Club<span>Jul 2023 – May 2026</span></p><ul><li>Founded a school-wide emergency preparedness initiative; ran 3 Teen CERT and 2 First Aid/BLS trainings with the fire department\'s emergency management branch, certifying about 150 students and reaching 300+ families.</li><li>Facilitated 2,000+ volunteer hours; U.S. Congressional Certificate of Recognition; FEMA Youth Preparedness Council team lead (Region 9).</li></ul></li><li><h3>Founder &amp; Team Captain</h3><p class="at">American Rocketry Challenge<span>Jul 2023 – May 2026</span></p><ul><li>Founded and captained a competitive rocketry team; raised $2,000 from business sponsors.</li></ul></li></ol>',
      },
      {
        id: 'skills',
        title: 'Skills',
        html: '<dl><dt>Programming &amp; tools</dt><dd>C++, Python, MATLAB, TypeScript, Next.js, React, Git, MySQL, LaTeX</dd><dt>Design &amp; fabrication</dt><dd>SolidWorks (CAD and FEA), Fusion 360, OpenRocket, CNC machining, FDM and SLA printing</dd><dt>Certifications</dt><dd>GIAC GFACT (cybersecurity), SolidWorks CSWA, FEMA CERT Basic Training, Red Cross CPR/AED</dd></dl>',
      },
      {
        id: 'awards',
        title: 'Awards',
        html: '<ul><li>Corgi Hackathon, 5th of 1,000+, Y Combinator Startup School<span class="when">Summer 2026</span></li><li>CyberPatriot National Finals, 2nd place, and Cisco Networking Challenge, 1st place<span class="when">2025 and 2026</span></li><li>VEX Robotics, 2x National Division Finalist, 4x VEX Worlds qualified, 3x California R4 States qualified</li><li>NCSF Scholar with Honors<span class="when">About the top 1% of 45,000 applicants, 2023</span></li><li>National Merit Commended Scholar and AP Scholar with Distinction</li><li>U.S. Congressional Certificate of Recognition, and VFW Citation and Medal</li></ul>',
      },
    ],
  },
};
