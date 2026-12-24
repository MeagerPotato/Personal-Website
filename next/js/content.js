// Every word on a page, as short as it can be: one fact a line, and nothing said twice.
// `spots` are the landmarks of a world, by their id in worlds/: title, and what it is about. A
// landmark that is not named here has no words, and shows no diamond. One that starts with # is a link.
const GIT = 'https://github.com/MeagerPotato/';
const job = (role, at, when, ...did) => ({ role, at, when, did });

export const PAGES = {
  about: {
    title: 'About me',
    summary:
      'I want to work on autonomous flight, robotics and spacecraft, and on the AI that runs them.',
    spots: {
      berkeley: ['UC Berkeley', 'Aerospace engineering, class of 2030.'],
      'cal-aero': [
        'Cal Aero SAE',
        'Avionics. Built a motor test jig; designing an ESP32 black box to correct for turbulence.',
      ],
      'fisher-lab': [
        'Fisher Lab',
        'Lab assistant. 3D printing, microcontrollers and rigs for research on fruit fly compass neurons.',
      ],
      '#hackathons-at-berkeley': [
        'Hackathons @ Berkeley',
        'Logistics Director 2026, Logistics Lead 2027.',
      ],
      raytheon: [
        'Raytheon',
        'Systems engineering intern, summer 2025. Reverse-engineered and documented a robotic system.',
      ],
      pad: [
        'Air Force Research Laboratory',
        'Engineer intern, summer 2024. Machining, 3D printing and museum prototypes.',
      ],
      troy: [
        'Troy High School',
        'Founded the rocketry team, co-founded the VEX team, four years of CyberPatriot.',
      ],
      preparedness: [
        'Troy Preparedness Club',
        'Founder. About 150 students certified, 300+ families reached.',
      ],
    },
  },
  contact: { title: 'Contact', summary: 'Email is the fastest way to reach me.' },
  resume: {
    title: 'Allen Hsieh',
    // The sections are the station's landmarks.
    parts: {
      experience: {
        title: 'Experience',
        jobs: [
          job(
            'Student Lab Assistant',
            'Fisher Lab, UC Berkeley',
            'Oct 2026 to now',
            'Fly stocks, 3D printing, microcontrollers and rig building for research on fruit fly compass neurons.',
          ),
          job(
            'Logistics Director 2026, Logistics Lead 2027',
            'Hackathons @ Berkeley',
            'Fall 2026 to now',
            'Planned catering and hacker buses for Cal Hacks 13.0 (3,000+ attendees).',
            'Sourced its merchandise from quote to delivery.',
          ),
          job(
            'Avionics Team Member',
            'Cal Aero SAE',
            'Fall 2026 to now',
            'Built a motor test jig that measures thrust, to choose motors for the competition RC plane.',
            'Designing an ESP32 telemetry and black-box system that corrects for turbulence through propeller power.',
          ),
          job(
            'Hacker & Attendee',
            'Y Combinator Startup School, San Francisco',
            'Summer 2026',
            'Placed 5th of 1,000+ at the Corgi Hackathon with RunItBack, built in 12 hours: one photo becomes a 3D place, for dementia therapy.',
          ),
          job(
            'Systems Engineering Intern',
            'Raytheon, Fullerton',
            'Summer 2025',
            'Reverse-engineered an Arduino-based robotic system; wrote its documentation, wiring diagrams and CAD.',
          ),
          job(
            'Engineer Intern',
            'Air Force Research Laboratory, Albuquerque',
            'Jun to Aug 2024',
            'Built prototypes with FDM and resin printing, laser cutting, and a CNC lathe and mill.',
            'Personal project: a staged-recovery rocket, 11 iterations to a 3,200 ft flight.',
          ),
        ],
      },
      education: {
        title: 'Education',
        jobs: [
          job('B.S. Aerospace Engineering', 'UC Berkeley', 'Expected May 2030'),
          job('Troy Tech Magnet Program', 'Troy High School, Fullerton', 'May 2026'),
        ],
      },
      leadership: {
        title: 'Leadership',
        jobs: [
          job(
            'Competitor & Windows Instructor',
            'AFA CyberPatriot',
            'Aug 2022 to May 2026',
            '2nd at the National Finals and 1st in the Cisco Networking Challenge, both in 2025 and 2026 (1,406 teams in CyberPatriot 17).',
            'Taught Windows to middle and high school students, 2024 to 2026.',
          ),
          job(
            'Co-Founder & Lead Programmer',
            'Troy VEX Robotics',
            'Jul 2023 to May 2026',
            'Grew it from 11 members to 90+, on 14 teams; ran a camp for 50+ students.',
            'Wrote autonomous navigation in C++: sensor fusion, odometry, motion profiling, Monte Carlo localization.',
          ),
          job(
            'Founder & President',
            'Troy Preparedness Club',
            'Jul 2023 to May 2026',
            '3 Teen CERT and 2 First Aid/BLS trainings: about 150 students certified, 300+ families reached, 2,000+ volunteer hours.',
            'Team lead on the FEMA Youth Preparedness Council, Region 9.',
          ),
          job(
            'Founder & Team Captain',
            'American Rocketry Challenge',
            'Jul 2023 to May 2026',
            'Raised $2,000 from business sponsors.',
          ),
        ],
      },
      skills: {
        title: 'Skills',
        facts: [
          ['Code', 'C++, Python, MATLAB, TypeScript, Next.js, React, Git, MySQL, LaTeX'],
          ['Build', 'SolidWorks (CAD, FEA), Fusion 360, OpenRocket, CNC machining, FDM and SLA'],
          ['Certified', 'GIAC GFACT, SolidWorks CSWA, FEMA CERT, Red Cross CPR/AED'],
        ],
      },
      awards: {
        title: 'Awards',
        facts: [
          ['Hackathon', 'Corgi Hackathon, 5th of 1,000+, 2026'],
          [
            'Security',
            'CyberPatriot National Finals, 2nd; Cisco Networking Challenge, 1st; 2025, 2026',
          ],
          [
            'Robotics',
            'VEX: National Division Finalist 2x; qualified for Worlds 4x, California R4 States 3x',
          ],
          [
            'Academic',
            'NCSF Scholar with Honors (about the top 1% of 45,000), National Merit Commended, AP Scholar with Distinction',
          ],
          ['Service', 'U.S. Congressional Certificate of Recognition; VFW Citation and Medal'],
        ],
      },
    },
  },

  software: { title: 'Software' },
  hardware: { title: 'Hardware' },
  hackathons: { title: 'Hackathons' },
  research: { title: 'Research' },

  cyberpatriot: {
    title: 'CyberPatriot',
    summary: 'The national youth cyber defense competition. 2nd at the finals, twice.',
    status: 'Completed',
    when: '2022 to 2026',
    role: 'Windows specialist and instructor',
    spots: {
      vault: [
        'The contest',
        'Broken computers and a clock. Close the holes, keep the services up.',
      ],
      'national-finals': [
        '2nd at the National Finals',
        '2025 and 2026. CyberPatriot 17 had 1,406 teams.',
      ],
      networking: ['1st in networking', 'Cisco Networking Challenge, 2025 and 2026.'],
      windows: ['Windows specialist', 'All four years. GIAC GFACT certified along the way.'],
      instructor: [
        'Instructor',
        'Taught Windows to middle and high school students, 2024 to 2026.',
      ],
    },
  },
  days2meet: {
    title: 'Days2Meet',
    summary: 'A group scheduling poll, by the hour or by whole days.',
    status: 'Shipped',
    when: 'Aug 2026',
    role: 'Solo',
    stack: 'Next.js, React, TypeScript, Tailwind, Supabase',
    links: [
      ['Open it', 'https://days2meet.allenkh.com'],
      ['Code', GIT + 'days2meet'],
    ],
    spots: {
      'best-field': ['The heat map', 'Shows when everyone is free.'],
      'dates-and-times': ['Dates and times', 'The classic grid: drag to paint your hours.'],
      'dates-only': ['Dates only', 'Mark whole days, for a trip or a break.'],
      'the-details-that-make-it-usable': ['No accounts', 'Type a name and start marking.'],
      'event-planner': [
        'Plans can change',
        'Move the dates, and the answers already given move with them.',
      ],
      'security-on-purpose': [
        'Security',
        'Row-level security, signed sessions, scrypt passwords, and an audit before launch.',
      ],
    },
  },
  'canadian-fish-demo': {
    title: 'Canadian Fish',
    summary: 'A six-player card game, also called Literature, live in the browser.',
    status: 'Shipped',
    when: 'Aug 2026',
    role: 'Solo',
    stack: 'TypeScript, React, Vite, Supabase Realtime, Vercel',
    links: [['Code', GIT + 'Canadian-Fish-Demo']],
    spots: {
      literature: [
        'The game',
        'Six players, 48 cards. Win sets by asking opponents for exact cards.',
      ],
      'room-code': ['Room codes', 'Open a table, share six letters, play. No accounts.'],
      'bots-that-deduce': [
        'Bots that deduce',
        'They fill empty seats, and reason from every ask and answer.',
      ],
      referee: [
        'The server is the referee',
        'Game logic runs there and reaches all six seats live.',
      ],
      'practice-drills': ['Practice drills', 'For when five friends are not available.'],
    },
  },
  fishai: {
    title: 'FishAI',
    summary: 'Bots for Canadian Fish, and the lab that measures them.',
    status: 'In progress',
    when: 'since Aug 2026',
    role: 'Solo',
    stack: 'TypeScript, React, Supabase, Rust, Python, LaTeX',
    links: [
      ['Open it', 'https://fishai.allenkh.com'],
      ['Code', GIT + 'FishAI'],
    ],
    spots: {
      fishai: ['Play it', 'Take a seat against five bots, or watch replays.'],
      'what-the-lab-found': [
        'It beats a third-party bot',
        'Monet v1.0 won 58.38% of 14,400 games against SESTINA.',
      ],
      'the-bots': [
        'Monet, now',
        'One small network imitates a stronger bot. A second, trained on what wins, can overrule it.',
      ],
      bass: [
        'Bass, before',
        'Nine play styles over one inference engine. Won 27.08% against SESTINA.',
      ],
      athena: ['ATHENA, next', 'Learns its own play from scratch.'],
      'how-it-is-built': ['Twelve papers', 'On the site, each with its LaTeX source.'],
    },
  },
  'fish-onboarding': {
    title: 'Fish Onboarding',
    summary: 'Learn Canadian Fish in about four minutes, by playing it.',
    status: 'Shipped',
    when: 'Aug 2026',
    role: 'Solo',
    stack: 'TypeScript, React, Vite',
    links: [
      ['Open it', 'https://fish-onboarding.vercel.app'],
      ['Code', GIT + 'Fish-Onboarding'],
    ],
    spots: {
      'first-step': ['Eight steps', '448 words in total.'],
      'first-checkpoint': [
        'Two checkpoints',
        'You make the move yourself. Both can be solved by deduction.',
      ],
      'nothing-is-hand-waved': [
        'The real rules',
        'Every step runs through the game’s own rules engine, and tests hold it to that.',
      ],
      'colour-never-carries-meaning-alone': [
        'Works without color',
        'Shape, glyph and border carry the meaning too.',
      ],
      'small-parcel': ['82 KB', 'The whole guide, gzipped. No accounts, no backend.'],
      'cheat-sheet': ['Cheat sheet', 'Everything else, on a page you can print.'],
    },
  },
  'fish-online': {
    title: 'Fish Online',
    summary: 'Canadian Fish online, beyond a single room code.',
    status: 'Planned',
  },
  'model-rocketry': {
    title: 'Model Rocketry',
    summary: 'A staged-recovery rocket flown to 3,200 ft, and the team I founded.',
    status: 'Completed',
    when: '2023 to 2026',
    role: 'Designer; team founder and captain',
    stack: 'OpenRocket, CAD',
    spots: {
      'launch-range': ['3,200 ft', 'By its own altimeter, and back under a parachute.'],
      'eleven-iterations': ['Eleven iterations', 'Designed, built and tested in summer 2024.'],
      'american-rocketry-challenge': [
        'American Rocketry Challenge',
        'Founded and captained the team. Raised $2,000 from sponsors.',
      ],
      'summer-2024': [
        'Air Force Research Laboratory',
        'Engineer intern that summer, in Albuquerque.',
      ],
    },
  },
  robotics: {
    title: 'Robotics',
    summary: 'My high school’s first VEX team, grown from 11 members to 90+.',
    status: 'Completed',
    when: '2023 to 2026',
    role: 'Co-founder and lead programmer',
    stack: 'C++',
    spots: {
      'motion-profiling': ['Motion profiling', 'Smooth moves with no one steering.'],
      'knowing-where-you-are': [
        'Knowing where it is',
        'Odometry, sensor fusion, and Monte Carlo localization for when the wheels slip.',
      ],
      'vex-worlds': ['VEX Worlds, qualified four times', 'National Division Finalist twice.'],
      'growing-a-program': ['Fourteen teams', 'By 2026.'],
      awards: ['National awards', 'Build, Create and Inspire.'],
      'summer-camp': ['Summer camp', 'For more than 50 students.'],
    },
  },
  'cal-hacks-13': {
    title: 'Cal Hacks 13.0',
    summary: 'Berkeley’s hackathon, with 3,000+ attendees.',
    status: 'Completed',
    when: 'Oct 23 to 25, 2026',
    role: 'Logistics Director',
    spots: {
      catering: ['Catering', 'I planned it for all 3,000+.'],
      'hacker-buses': ['Hacker buses', 'I planned the buses that brought hackers in.'],
      'hackathons-at-berkeley': ['Hackathons @ Berkeley', 'The student team that runs it.'],
    },
  },
  'hackathons-at-berkeley': {
    title: 'Hackathons @ Berkeley',
    summary: 'The student team behind Cal Hacks. I run logistics.',
    status: 'In progress',
    when: 'since Sep 2026',
    role: 'Logistics Director 2026, Logistics Lead 2027',
    spots: {
      catering: ['Catering', 'Planned for 3,000+ people at Cal Hacks 13.0.'],
      'hacker-buses': ['Hacker buses', 'The rides that bring people in.'],
      merchandise: ['Merchandise', 'From vendor quotes to delivery.'],
    },
  },
  'hackgt-13': {
    title: 'HackGT 13',
    summary: 'The NSA’s HEARSAY challenge: how likely is it that a voice is synthetic?',
    status: 'Shipped',
    when: 'Sep 2026',
    stack: 'Python, Hugging Face, ONNX, LightGBM, Docker',
    links: [['Code', GIT + 'hearsay-dh-squad']],
    spots: {
      'four-detectors-and-sixteen-experts': [
        'Four detectors, sixteen experts',
        'The detectors give the score. The experts write down why.',
      ],
      'read-the-data-before-training-anything': [
        'Data first',
        'The test clips were about 17 dB noisier than the ASVspoof 2019 benchmark. That noise broke published detectors.',
      ],
      results: [
        'Better on unseen fakes',
        'An error cost of 0.153, against 0.179 for the best-known published detector.',
      ],
      'false-alarm': ['Never accuse a real voice', 'A false alarm costs four times a miss.'],
    },
  },
  corgi: {
    title: 'Corgi Hackathon',
    summary: 'RunItBack, built in twelve hours. 5th of more than 1,000.',
    status: 'Completed',
    when: 'summer 2026',
    spots: {
      runitback: ['RunItBack', 'Turns one photo into a 3D place you can explore.'],
      reminiscence: ['Reminiscence therapy', 'Made for people living with dementia.'],
      'fifth-place': ['5th place', 'At Y Combinator’s Startup School.'],
    },
  },
  'sports-analysis': {
    title: 'Sports Analysis',
    status: 'Planned',
  },
  kalshi: {
    title: 'Kalshi',
    summary: 'A prediction-market project that grows out of the sports research.',
    status: 'Planned',
  },
};
