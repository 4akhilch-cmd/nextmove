import type { Page } from '@playwright/test';

/** Mode for mocked `/api/*` route handlers in Playwright tests. */
export type MockApiMode = 'ai' | 'fallback';

/** Intercepts all `/api/*` endpoints so e2e tests run offline with zero Gemini key. */
export async function mockApiRoutes(page: Page, mode: MockApiMode = 'ai'): Promise<void> {
  const source = mode;

  await page.route('**/api/health', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: true,
        aiConfigured: mode === 'ai',
        model: 'gemini-flash-latest',
        embedModel: 'gemini-embedding-001',
      }),
    });
  });

  await page.route('**/api/explain', async (route) => {
    const req = route.request().postDataJSON() as {
      gaps: { skillId: string; skillName: string }[];
    };
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        source,
        explanations: req.gaps.map((g) => ({
          skillId: g.skillId,
          why: `${g.skillName} proves you can ship reliable backend services.`,
        })),
      }),
    });
  });

  await page.route('**/api/explain-stream', async (route) => {
    const req = route.request().postDataJSON() as {
      streams: { streamId: string; name: string; fitPercent: number }[];
    };
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        source,
        explanations: req.streams.map((s) => ({
          streamId: s.streamId,
          why: `${s.name} fits your interests (${String(s.fitPercent)}% rule fit); review the trade-offs below.`,
        })),
      }),
    });
  });

  await page.route('**/api/projects', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        source,
        projects: [
          {
            id: 'ai-backend-1',
            title: 'Campus Events API',
            pitch: 'A secure REST API for college fests with JWT auth, pytest and Docker.',
            skills: ['testing', 'auth-security', 'docker', 'rest-apis'],
            tags: ['apis', 'open-source'],
            milestones: [
              { title: 'Design schema and routes', hours: 4 },
              { title: 'Implement CRUD with validation', hours: 4 },
              { title: 'Add JWT auth and role checks', hours: 4 },
              { title: 'Write pytest suite and Dockerfile', hours: 4 },
            ],
            recruiterSees: 'A tested, containerised API with real auth.',
            readmeChecklist: ['Live API link', 'Schema diagram', 'Docker run steps'],
          },
          {
            id: 'ai-backend-2',
            title: 'GitHub Issue Triage Bot',
            pitch: 'A webhook backend that labels new issues using deterministic rules.',
            skills: ['testing', 'auth-security', 'docker'],
            tags: ['open-source', 'apis'],
            milestones: [
              { title: 'Verify webhook signatures', hours: 4 },
              { title: 'Classify issues by rules', hours: 4 },
              { title: 'Store history in SQLite', hours: 4 },
              { title: 'Add tests and containerise', hours: 4 },
            ],
            recruiterSees: 'Real webhook security and clean tests.',
            readmeChecklist: ['Webhook setup', 'Security notes', 'Test instructions'],
          },
          {
            id: 'ai-backend-3',
            title: 'URL Shortener with Analytics',
            pitch: 'Fast link shortener with click counters and rate limiting.',
            skills: ['testing', 'rest-apis', 'sql-databases'],
            tags: ['apis'],
            milestones: [
              { title: 'Model link tables', hours: 4 },
              { title: 'Build shorten & redirect endpoints', hours: 4 },
              { title: 'Add rate limits', hours: 4 },
              { title: 'Test and deploy', hours: 4 },
            ],
            recruiterSees: 'Clean data modelling and performance thinking.',
            readmeChecklist: ['Architecture sketch', 'API table', 'Test steps'],
          },
        ],
      }),
    });
  });

  await page.route('**/api/match', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        source,
        opportunities: [
          {
            id: 'google-summer-of-code',
            eligible: true,
            monthsAhead: 3,
            ruleScore: 1,
            score: 0.95,
          },
          {
            id: 'smart-india-hackathon',
            eligible: true,
            monthsAhead: 8,
            ruleScore: 0.8,
            score: 0.86,
          },
        ],
        projects: [],
      }),
    });
  });

  await page.route('**/api/live', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(
        mode === 'ai'
          ? {
              source: 'ai',
              results: [
                {
                  title: 'LFX Mentorship — Upcoming Term',
                  summary: 'Remote paid open-source mentorships across CNCF backend projects.',
                  sourceUrl: 'https://lfx.linuxfoundation.org/tools/mentorship/',
                  sourceLabel: 'lfx.linuxfoundation.org',
                  label: 'Live search result, verify on the official site',
                },
              ],
            }
          : {
              source: 'fallback',
              results: [],
              notice: 'Live search is unavailable right now. Showing the curated radar only.',
            },
      ),
    });
  });

  await page.route('**/api/profile', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        source,
        githubBio: '2nd-yr CSE student building tested Python & Flask APIs.',
        linkedinHeadline: 'Year 2 B.Tech CSE | Aspiring Backend Developer | Python, Flask, SQL',
        about:
          'I am a 2nd-year B.Tech CSE student focused on backend engineering with Python, Flask and SQL.',
      }),
    });
  });

  await page.route('**/api/week', async (route) => {
    const req = route.request().postDataJSON() as {
      tasks: { id: string; category: string; title: string; detail: string; minutes: number }[];
    };
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        source,
        tasks: req.tasks.map((t) => ({
          ...t,
          title: mode === 'ai' ? `${t.title} (guided)` : t.title,
        })),
      }),
    });
  });
}
