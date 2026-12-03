/**
 * @module ui/preview-data
 * Realistic sample view-models for Riya (2nd-year B.Tech CSE in Hyderabad,
 * backend target, 8 hrs/week) aligned with `src/data/demo-student.json`,
 * `src/data/roles.json` and `src/data/opportunities.json`.
 */
import { STUDENT_LIMITS } from '../config';
import type {
  LandingVM,
  LiveResultVM,
  OpportunitiesVM,
  OpportunityCardVM,
  PolishVM,
  ProfileVM,
  ProjectsVM,
  RerouteVM,
  SkillGapVM,
  SkillRowVM,
  WeekVM,
} from './types';

/** Sample Screen 0 (Landing) view-model. */
export const SAMPLE_LANDING: LandingVM = {
  pitch: 'Turn what you have built into your next clear move.',
  lead: 'NextMove reads your real GitHub evidence, maps the exact gap to your target engineering role, and plans one realistic week at a time.',
  moves: [
    {
      title: '1. Audit your real proof',
      body: 'Rules inspect your public repos and self-ratings to mark each skill Have, Partial or Missing.',
    },
    {
      title: '2. Build what closes the gap',
      body: 'Pick one portfolio project broken into 4 weekly milestones scaled to your real hours budget.',
    },
    {
      title: '3. Adapt every week',
      body: 'Check off tasks, set Google Calendar reminders, and let check-ins re-route around exams or new interests.',
    },
  ],
  honesty:
    'Not a chatbot, not a job portal, not a resume generator. You stay in control of every decision; rules decide every score and date.',
  demo: {
    name: 'Riya · 2nd-year B.Tech CSE, Hyderabad',
    summary:
      'Target: Backend Developer · 8 hrs/week · 6 original repos (Python, C++, Flask, SQLite)',
    quote:
      "I know some Python and did a college project. I don't know which role to aim for, which skills I'm missing, which projects to build, which hackathons to join, or how to get my first internship.",
  },
  explainer: {
    title: 'Just finished Class 10?',
    intro:
      'Choosing your stream after Class 10 does not lock your life forever, but knowing which doors each stream keeps open helps.',
    streams: [
      {
        name: 'Science (PCM)',
        summary:
          'Required for B.Tech / B.E., B.Sc CS and architecture; keeps engineering and research open.',
      },
      {
        name: 'Commerce + Maths',
        summary: 'Leads to finance, economics, business analytics, CA and management degrees.',
      },
      {
        name: 'Humanities / Arts',
        summary: 'Strong base for law, design, public policy, psychology and journalism.',
      },
    ],
    sources: [
      { label: 'NCERT Career Guidance', href: 'https://ncert.nic.in/' },
      { label: 'AICTE Official Portal', href: 'https://www.aicte-india.org/' },
    ],
  },
};

/** Sample Screen 1 (Profile) view-model for Riya. */
export const SAMPLE_PROFILE: ProfileVM = {
  values: {
    stage: 'college',
    name: 'Riya',
    year: 2,
    weeklyHours: 8,
    targetRole: 'backend',
    interests: ['apis', 'hackathons', 'open-source'],
    githubUsername: 'riya-codes-demo',
  },
  stages: [
    { value: 'class10', label: 'Just finished Class 10' },
    { value: 'intermediate', label: 'Intermediate (11th / 12th)' },
    { value: 'college', label: 'Engineering College (B.Tech)' },
  ],
  years: [
    { value: '1', label: '1st year' },
    { value: '2', label: '2nd year' },
    { value: '3', label: '3rd year' },
    { value: '4', label: '4th year' },
  ],
  roles: [
    {
      value: 'backend',
      label: 'Backend Developer',
      description: 'APIs, databases, security and reliability.',
    },
    {
      value: 'frontend',
      label: 'Frontend Developer',
      description: 'Accessible interfaces, TypeScript and performance.',
    },
    {
      value: 'fullstack',
      label: 'Full-Stack Developer',
      description: 'End-to-end web apps from UI to database.',
    },
    {
      value: 'data-ml',
      label: 'Data Scientist / ML Engineer',
      description: 'Data pipelines, statistics and ML models.',
    },
    {
      value: 'android',
      label: 'Android Developer',
      description: 'Kotlin, Jetpack Compose and mobile architecture.',
    },
    {
      value: 'cloud-devops',
      label: 'Cloud / DevOps Engineer',
      description: 'Linux, containers, CI/CD and cloud infra.',
    },
    {
      value: 'cybersecurity',
      label: 'Cybersecurity Analyst',
      description: 'Networking, web security and ethical testing.',
    },
  ],
  interests: [
    { value: 'apis', label: 'APIs' },
    { value: 'web', label: 'Web' },
    { value: 'hackathons', label: 'Hackathons' },
    { value: 'open-source', label: 'Open source' },
    { value: 'ai-ml', label: 'AI & ML' },
    { value: 'cloud', label: 'Cloud' },
    { value: 'devops', label: 'DevOps' },
    { value: 'security', label: 'Security' },
    { value: 'competitive-programming', label: 'Competitive programming' },
    { value: 'data', label: 'Data' },
  ],
  ratingScale: [
    { value: 'none', label: 'Not yet' },
    { value: 'learning', label: 'Learning' },
    { value: 'confident', label: 'Confident' },
  ],
  selfRatings: [
    { skillId: 'rest-apis', skillName: 'REST APIs', rating: 'learning' },
    { skillId: 'sql-databases', skillName: 'SQL and relational databases', rating: 'learning' },
    { skillId: 'testing', skillName: 'Automated testing', rating: 'none' },
    { skillId: 'docker', skillName: 'Docker and containers', rating: 'none' },
  ],
  limits: {
    minHours: STUDENT_LIMITS.minWeeklyHours,
    maxHours: STUDENT_LIMITS.maxWeeklyHours,
    maxName: STUDENT_LIMITS.maxNameLength,
    maxInterests: STUDENT_LIMITS.maxInterests,
  },
  errors: {},
  github: {
    status: 'ready',
    evidence: {
      login: 'riya-codes-demo',
      profileUrl: 'https://github.com/riya-codes-demo',
      originalRepos: 6,
      readmeRepos: 4,
      totalStars: 6,
      lastPushLabel: '3 days ago (25 Nov 2026)',
      languages: [
        { name: 'Python', shareLabel: '3 repos' },
        { name: 'C++', shareLabel: '1 repo' },
        { name: 'JavaScript', shareLabel: '1 repo' },
      ],
      topics: ['flask', 'rest-api', 'sqlite', 'dsa', 'mysql'],
      recorded: true,
    },
  },
};

const SKILL_AUTH: SkillRowVM = {
  id: 'auth-security',
  name: 'Authentication and API security',
  weight: 2,
  status: 'missing',
  evidence: 'No matching repos or topics for jwt, oauth, authentication or security.',
  learn: [
    {
      label: 'OWASP Auth Cheat Sheet',
      href: 'https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html',
    },
  ],
};

const SKILL_TESTING: SkillRowVM = {
  id: 'testing',
  name: 'Automated testing',
  weight: 2,
  status: 'missing',
  evidence: 'No pytest, unittest or CI test topics found; self-rated not yet.',
  learn: [
    {
      label: 'pytest: Get started',
      href: 'https://docs.pytest.org/en/stable/getting-started.html',
    },
  ],
};

const SKILL_DOCKER: SkillRowVM = {
  id: 'docker',
  name: 'Docker and containers',
  weight: 2,
  status: 'missing',
  evidence: 'No Dockerfile or container topics in original repos; self-rated not yet.',
  learn: [{ label: 'Docker: Get started', href: 'https://docs.docker.com/get-started/' }],
};

const RIYA_SKILLS: readonly SkillRowVM[] = [
  {
    id: 'backend-language',
    name: 'A backend language',
    weight: 3,
    status: 'strong',
    evidence:
      'Python found in 3 original repos (flask-library-api, weather-cli, campus-canteen-system), last pushed 12 days ago.',
    learn: [{ label: 'Python official tutorial', href: 'https://docs.python.org/3/tutorial/' }],
  },
  {
    id: 'rest-apis',
    name: 'REST APIs',
    weight: 3,
    status: 'partial',
    evidence:
      '1 original repo matched topics "flask", "rest-api" (flask-library-api); self-rated learning.',
    learn: [
      { label: 'MDN: HTTP', href: 'https://developer.mozilla.org/en-US/docs/Web/HTTP' },
      { label: 'roadmap.sh: API design', href: 'https://roadmap.sh/api-design' },
    ],
  },
  {
    id: 'sql-databases',
    name: 'SQL and relational databases',
    weight: 3,
    status: 'partial',
    evidence:
      '2 original repos matched topics "sqlite", "mysql"; no migrations or schema design repo yet.',
    learn: [
      {
        label: 'PostgreSQL tutorial',
        href: 'https://www.postgresql.org/docs/current/tutorial.html',
      },
    ],
  },
  {
    id: 'git',
    name: 'Git and GitHub',
    weight: 2,
    status: 'strong',
    evidence: '6 original repos with 4 READMEs, active pushes within the last week.',
    learn: [{ label: 'Pro Git book', href: 'https://git-scm.com/book/en/v2' }],
  },
  {
    id: 'dsa',
    name: 'Data structures and algorithms',
    weight: 2,
    status: 'partial',
    evidence: '1 original repo (dsa-practice in C++, pushed 3 days ago); self-rated learning.',
    learn: [
      {
        label: 'roadmap.sh: DSA',
        href: 'https://roadmap.sh/datastructures-and-algorithms',
      },
    ],
  },
  SKILL_AUTH,
  SKILL_TESTING,
  SKILL_DOCKER,
];

/** Sample Screen 2 (Skill gap) view-model for Riya. */
export const SAMPLE_GAP: SkillGapVM = {
  roleTitle: 'Backend Developer',
  readinessPercent: 47,
  readinessLabel:
    'You have solid Python and Git foundations; closing auth, testing and Docker unlocks backend internships.',
  counts: { strong: 2, partial: 3, missing: 3 },
  topGaps: [
    {
      rank: 1,
      skill: SKILL_AUTH,
      why: {
        status: 'ready',
        source: 'ai',
        data: 'Every backend internship tests whether you can protect routes with real authentication and input validation instead of leaving endpoints open.',
      },
    },
    {
      rank: 2,
      skill: SKILL_TESTING,
      why: {
        status: 'ready',
        source: 'ai',
        data: 'Automated pytest checks prove your API handles bad input and edge cases cleanly, which immediately separates student projects from production code.',
      },
    },
    {
      rank: 3,
      skill: SKILL_DOCKER,
      why: {
        status: 'ready',
        source: 'fallback',
        data: 'Containers make your backend reproducible on any reviewer’s laptop in one command, a core expectation for backend teams.',
      },
    },
  ],
  skills: RIYA_SKILLS,
};

/** Sample Screen 3 (Projects) view-model for Riya. */
export const SAMPLE_PROJECTS: ProjectsVM = {
  roleTitle: 'Backend Developer',
  selectedId: 'backend-campus-events-api',
  ideas: {
    status: 'ready',
    source: 'ai',
    data: [
      {
        id: 'backend-campus-events-api',
        title: 'Campus Events API',
        pitch:
          'A secure REST API that lets college clubs publish fest events and students register, with roles and a real PostgreSQL database.',
        skills: [
          { name: 'Auth & security', closesGap: true },
          { name: 'Automated testing', closesGap: true },
          { name: 'Docker', closesGap: true },
          { name: 'REST APIs', closesGap: false },
          { name: 'SQL', closesGap: false },
        ],
        milestones: [
          { title: 'Design endpoints and SQL schema', hours: 3.5, weekLabel: 'Week 1' },
          {
            title: 'Build CRUD routes with strict input validation',
            hours: 4,
            weekLabel: 'Week 2',
          },
          { title: 'Add JWT login and club-admin role checks', hours: 4, weekLabel: 'Week 3' },
          { title: 'Write pytest suite, Dockerfile and deploy', hours: 4, weekLabel: 'Week 4' },
        ],
        totalLabel: '15.5 h · 4 weeks',
        recruiterSees:
          'A deployed, documented API with auth, tests and a schema diagram: proof you can ship a real backend.',
        readmeChecklist: [
          'One-line description and live API link',
          'Endpoint table with example curl requests',
          'Database schema diagram',
          'How to run locally with Docker Compose',
          'How to run the pytest suite',
        ],
      },
      {
        id: 'backend-issue-triage-bot',
        title: 'GitHub Issue Triage Bot',
        pitch:
          'A webhook service that labels new issues in your repos by simple rules, built the way open-source maintainers need.',
        skills: [
          { name: 'Auth & security', closesGap: true },
          { name: 'Automated testing', closesGap: true },
          { name: 'Docker', closesGap: true },
          { name: 'REST APIs', closesGap: false },
        ],
        milestones: [
          { title: 'Receive webhooks and verify HMAC signatures', hours: 3.5, weekLabel: 'Week 1' },
          {
            title: 'Classify issues with deterministic keyword rules',
            hours: 4,
            weekLabel: 'Week 2',
          },
          { title: 'Persist events in SQLite with an admin route', hours: 4, weekLabel: 'Week 3' },
          { title: 'Add tests, containerise and deploy free tier', hours: 4, weekLabel: 'Week 4' },
        ],
        totalLabel: '15.5 h · 4 weeks',
        recruiterSees:
          'Real-world integration work: webhook signature verification, tests and an open-source tool.',
        readmeChecklist: [
          'Screenshot of auto-labelled issues',
          'Webhook setup guide',
          'Security notes on signature checks',
          'Contributing and test commands',
        ],
      },
      {
        id: 'backend-url-shortener',
        title: 'URL Shortener with Analytics',
        pitch:
          'Shorten links, redirect fast and count clicks with rate limiting and caching like a production service.',
        skills: [
          { name: 'Automated testing', closesGap: true },
          { name: 'REST APIs', closesGap: false },
          { name: 'SQL', closesGap: false },
          { name: 'System design', closesGap: false },
        ],
        milestones: [
          { title: 'Model short links and click events in SQL', hours: 3, weekLabel: 'Week 1' },
          { title: 'Build shorten and redirect endpoints', hours: 4, weekLabel: 'Week 2' },
          { title: 'Add Redis caching and per-IP rate limits', hours: 4, weekLabel: 'Week 3' },
          { title: 'Load-test, document numbers and deploy', hours: 4, weekLabel: 'Week 4' },
        ],
        totalLabel: '15 h · 4 weeks',
        recruiterSees:
          'Performance thinking: caching, rate limits and real load-test numbers in the README.',
        readmeChecklist: [
          'Architecture sketch (API, DB, cache)',
          'Load-test latency numbers',
          'API reference',
          'Setup and test commands',
        ],
      },
    ],
  },
};

/** Sample curated opportunity cards aligned with `src/data/opportunities.json`. */
export const SAMPLE_OPPORTUNITY_CARDS: readonly OpportunityCardVM[] = [
  {
    id: 'google-summer-of-code',
    name: 'Google Summer of Code',
    organiser: 'Google',
    typeLabel: 'Open source',
    eligibility: '18+ and new or beginner open-source contributors; students welcome.',
    usualMonths: [3, 4],
    usualMonthsLabel: 'Mar–Apr',
    nextWindowLabel: 'Next window: Mar 2027',
    fitReasons: ['Matches Backend', 'Matches open-source', 'Year 2 eligible'],
    url: 'https://summerofcode.withgoogle.com/',
    calendarUrl:
      'https://calendar.google.com/calendar/render?action=TEMPLATE&text=Check+Google+Summer+of+Code+applications&dates=20270301/20270302',
  },
  {
    id: 'google-step',
    name: 'Google STEP internship',
    organiser: 'Google',
    typeLabel: 'Internship',
    eligibility: '1st and 2nd-year undergraduate CS students.',
    usualMonths: [10, 11],
    usualMonthsLabel: 'Oct–Nov',
    nextWindowLabel: 'Next window: Oct 2027',
    fitReasons: ['Matches Backend', 'Matches APIs', 'Year 2 eligible'],
    url: 'https://buildyourfuture.withgoogle.com/programs/step',
    calendarUrl:
      'https://calendar.google.com/calendar/render?action=TEMPLATE&text=Check+Google+STEP+internship+window&dates=20271001/20271002',
  },
  {
    id: 'smart-india-hackathon',
    name: 'Smart India Hackathon',
    organiser: "Ministry of Education's Innovation Cell & AICTE",
    typeLabel: 'Hackathon',
    eligibility: 'Teams from the same institution via internal college hackathon.',
    usualMonths: [8, 9],
    usualMonthsLabel: 'Aug–Sep',
    nextWindowLabel: 'Next window: Aug 2027',
    fitReasons: ['Matches Backend', 'Matches hackathons', 'Year 2 eligible'],
    url: 'https://www.sih.gov.in/',
    calendarUrl:
      'https://calendar.google.com/calendar/render?action=TEMPLATE&text=Prepare+for+Smart+India+Hackathon&dates=20270801/20270802',
  },
  {
    id: 'lfx-mentorship',
    name: 'LFX Mentorship',
    organiser: 'The Linux Foundation',
    typeLabel: 'Open source',
    eligibility: 'Open-source contributors and engineering students across 3 annual terms.',
    usualMonths: [1, 2, 4, 5, 7, 8],
    usualMonthsLabel: 'Jan–Feb, Apr–May, Jul–Aug',
    nextWindowLabel: 'Next window: Jan 2027',
    fitReasons: ['Matches Backend', 'Matches open-source', 'Year 2 eligible'],
    url: 'https://lfx.linuxfoundation.org/tools/mentorship/',
    calendarUrl:
      'https://calendar.google.com/calendar/render?action=TEMPLATE&text=Check+LFX+Mentorship+Spring+term&dates=20270115/20270116',
  },
];

/** Sample grounded live search results. */
export const SAMPLE_LIVE_RESULTS: readonly LiveResultVM[] = [
  {
    title: 'LFX Mentorship — Spring 2027 Applications',
    summary:
      'Open-source backend and cloud-native mentorships with CNCF projects; stipends available for students.',
    sourceUrl: 'https://lfx.linuxfoundation.org/tools/mentorship/',
    sourceLabel: 'lfx.linuxfoundation.org',
  },
  {
    title: 'MLH 2027 Season Online & India Hackathons',
    summary:
      'Weekend student hackathons with backend/API tracks open to 2nd-year engineering teams.',
    sourceUrl: 'https://mlh.io/',
    sourceLabel: 'mlh.io',
  },
];

/** Sample Screen 4 (Opportunities) view-model for Riya. */
export const SAMPLE_OPPORTUNITIES: OpportunitiesVM = {
  filters: {
    types: [
      { value: 'hackathon', label: 'Hackathon', checked: true },
      { value: 'internship', label: 'Internship', checked: true },
      { value: 'open-source', label: 'Open source', checked: true },
      { value: 'fellowship', label: 'Fellowship', checked: true },
      { value: 'competition', label: 'Competition', checked: true },
      { value: 'scholarship', label: 'Scholarship', checked: false },
    ],
    eligibleOnly: true,
    yearLabel: '2nd year',
  },
  items: SAMPLE_OPPORTUNITY_CARDS,
  totalCount: 21,
  currentMonth: 12,
  live: { status: 'ready', source: 'ai', data: SAMPLE_LIVE_RESULTS },
};

/** Sample Screen 5 (Profile polish) view-model for Riya. */
export const SAMPLE_POLISH: PolishVM = {
  suggestions: {
    status: 'ready',
    source: 'ai',
    data: [
      {
        kind: 'github-bio',
        label: 'GitHub bio',
        maxChars: 160,
        text: '2nd-yr CSE student in Hyderabad building Python/Flask REST APIs & SQL backends. Currently shipping Campus Events API with JWT auth, pytest & Docker.',
        evidence: ['flask-library-api', 'campus-canteen-system', 'Campus Events API'],
      },
      {
        kind: 'linkedin-headline',
        label: 'LinkedIn headline',
        maxChars: 220,
        text: 'B.Tech CSE (2nd Year) | Aspiring Backend Developer | Python, Flask, SQL & C++ DSA | Building tested, containerised REST APIs',
        evidence: ['3 Python repos', 'dsa-practice (C++)', 'SQLite & MySQL'],
      },
      {
        kind: 'about',
        label: 'About paragraph',
        maxChars: 600,
        text: "I'm a 2nd-year B.Tech CSE student in Hyderabad focusing on backend engineering. So far I've built a Flask library REST API with SQLite, a MySQL canteen ordering app, and a daily C++ DSA practice repo. Right now I'm closing my gaps in API authentication, automated pytest suites, and Docker by building the Campus Events API. I'm excited about open-source programs like GSoC and LFX Mentorship and preparing for my first backend internship.",
        evidence: ['6 original GitHub repos', 'Top 3 gaps', 'GSoC & LFX targets'],
      },
    ],
  },
};

/** Sample re-route proposal showing a pending role switch with transferable skills. */
export const SAMPLE_ROLE_SWITCH_REROUTE: RerouteVM = {
  kind: 'role-switch',
  title: 'Role switch proposed: Backend → Full-Stack',
  reason:
    'You flagged a new interest in Full-Stack. Review what transfers before changing your plan.',
  factor: 1.0,
  nextWeekLabel: 'Next week stays at 8.0 hrs/week if approved.',
  roleSwitch: {
    fromRole: 'Backend Developer',
    toRole: 'Full-Stack Developer',
    transferable: [
      'A backend language',
      'REST APIs',
      'SQL and relational databases',
      'Git and GitHub',
    ],
    newGaps: ['TypeScript', 'A UI framework (React, Vue or Svelte)', 'Web accessibility'],
    decision: 'pending',
  },
};

/** Sample Screen 6 (This week — the agent) view-model for Riya. */
export const SAMPLE_WEEK: WeekVM = {
  plan: {
    weekNumber: 3,
    rangeLabel: 'Mon 7 Dec – Sun 13 Dec',
    budgetLabel: '8.0 h budget (480 min)',
    loadFactor: 1.0,
    wording: 'ai',
    done: 2,
    percent: 50,
    tasks: [
      {
        id: 'w3-t1',
        category: 'learn',
        title: 'Read OWASP JWT & password-hashing basics',
        detail:
          'Walk through the OWASP Auth Cheat Sheet and note 4 checks for your Flask login route.',
        minutes: 90,
        dayLabel: 'Mon',
        done: true,
        calendarUrl:
          'https://calendar.google.com/calendar/render?action=TEMPLATE&text=OWASP+Auth+basics&dates=20261207T123000Z/20261207T140000Z',
      },
      {
        id: 'w3-t2',
        category: 'build',
        title: 'Campus Events API — Milestone 1: design endpoints & SQL schema',
        detail:
          'Draft the users, clubs, events and registrations tables plus an endpoint table in your README.',
        minutes: 180,
        dayLabel: 'Wed',
        done: true,
        calendarUrl:
          'https://calendar.google.com/calendar/render?action=TEMPLATE&text=Campus+Events+API+schema&dates=20261209T123000Z/20261209T153000Z',
      },
      {
        id: 'w3-t3',
        category: 'learn',
        title: 'Write your first 3 pytest API tests',
        detail:
          'Follow the pytest Getting Started guide and add health-check and 400-validation tests.',
        minutes: 120,
        dayLabel: 'Fri',
        done: false,
        calendarUrl:
          'https://calendar.google.com/calendar/render?action=TEMPLATE&text=Write+first+3+pytest+tests&dates=20261211T123000Z/20261211T143000Z',
      },
      {
        id: 'w3-t4',
        category: 'apply',
        title: 'Shortlist 2 CNCF / LFX Mentorship repos',
        detail:
          'Bookmark LFX Mentorship Spring term and read one good-first-issue in a Python backend repo.',
        minutes: 90,
        dayLabel: 'Sat',
        done: false,
        calendarUrl:
          'https://calendar.google.com/calendar/render?action=TEMPLATE&text=Shortlist+LFX+Mentorship+repos&dates=20261212T123000Z/20261212T140000Z',
      },
    ],
  },
  checkIn: {
    exams: false,
    newInterest: true,
    interestRole: 'fullstack',
    roleOptions: [
      { value: 'fullstack', label: 'Full-Stack Developer' },
      { value: 'cloud-devops', label: 'Cloud / DevOps Engineer' },
      { value: 'data-ml', label: 'Data Scientist / ML Engineer' },
      { value: 'cybersecurity', label: 'Cybersecurity Analyst' },
    ],
  },
  reroute: SAMPLE_ROLE_SWITCH_REROUTE,
  history: [
    {
      weekNumber: 3,
      rangeLabel: '7 Dec – 13 Dec',
      percent: 50,
      loadFactor: 1.0,
      note: 'In progress — Campus Events API Milestone 1 completed.',
      current: true,
    },
    {
      weekNumber: 2,
      rangeLabel: '30 Nov – 6 Dec',
      percent: 100,
      loadFactor: 0.7,
      note: 'Lighter recovery week finished cleanly; load restored to ×1.0.',
      current: false,
    },
    {
      weekNumber: 1,
      rangeLabel: '23 Nov – 29 Nov',
      percent: 33,
      loadFactor: 1.0,
      note: 'Mid-semester lab deadlines — completion < 40%, auto-scaled next week ×0.7.',
      current: false,
    },
  ],
};
