import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { mockApiRoutes } from './mocks';

const STEPS = [
  { id: 'landing', heading: /Turn what you have built/i },
  { id: 'profile', heading: /Tell NextMove where you are/i },
  { id: 'gap', heading: /Your skill gap/i },
  { id: 'projects', heading: /Build one/i },
  { id: 'opportunities', heading: /Opportunities radar/i },
  { id: 'polish', heading: /Polish your public profile/i },
  { id: 'week', heading: /This week/i },
] as const;

async function assertNoSeriousA11yViolations(page: Page, context: string): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const severe = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  );
  expect(
    severe,
    `Accessibility violations in ${context}: ${JSON.stringify(
      severe.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length })),
      null,
      2,
    )}`,
  ).toEqual([]);
}

async function assertNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}

async function setTheme(page: Page, theme: 'light' | 'dark'): Promise<void> {
  if (theme === 'dark') {
    await page.getByRole('button', { name: /Theme: Auto/i }).click();
  } else {
    await page.getByRole('button', { name: /Theme: Auto/i }).click();
    await page.getByRole('button', { name: /Theme: Dark/i }).click();
  }
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
}

for (const theme of ['light', 'dark'] as const) {
  test(`zero serious/critical axe-core violations across all 7 steps in ${theme} mode`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await mockApiRoutes(page, 'ai');
    await page.goto('/');
    await setTheme(page, theme);

    // Scan landing before loading demo
    await expect(page.getByRole('heading', { level: 2, name: STEPS[0].heading })).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await assertNoSeriousA11yViolations(page, `${theme}/landing`);

    // Load demo student so all 7 steps unlock
    await page.getByRole('button', { name: 'Try the demo student' }).click();
    await expect(page.getByRole('heading', { level: 2, name: STEPS[2].heading })).toBeVisible();

    const nav = page.getByRole('navigation', { name: 'Career plan steps' });
    const navButtons = [
      { id: 'profile', heading: STEPS[1].heading },
      { id: 'gap', heading: STEPS[2].heading },
      { id: 'projects', heading: STEPS[3].heading },
      { id: 'opportunities', heading: STEPS[4].heading },
      { id: 'polish', heading: STEPS[5].heading },
      { id: 'week', heading: STEPS[6].heading },
    ];

    for (const step of navButtons) {
      await nav.locator(`[data-step="${step.id}"]`).click();
      await expect(page.getByRole('heading', { level: 2, name: step.heading })).toBeVisible();
      // Wait for any skeleton loading state to finish before scanning
      await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
      await assertNoHorizontalOverflow(page);
      await assertNoSeriousA11yViolations(page, `${theme}/${step.id}`);
    }
  });

  test(`zero serious/critical axe-core violations on Discover step in ${theme} mode`, async ({
    page,
  }) => {
    await mockApiRoutes(page, 'ai');
    await page.goto('/');
    await setTheme(page, theme);

    await page.getByRole('button', { name: 'Start with my profile' }).click();
    await page.getByLabel('Just finished Class 10').check();
    await page.getByRole('button', { name: 'Next: Discover your stream' }).click();
    await expect(
      page.getByRole('heading', { level: 2, name: /Discover your path/i }),
    ).toBeVisible();
    const fieldsets = page.locator('form[data-form="assessment"] fieldset');
    for (let i = 0; i < 10; i += 1) {
      await fieldsets.nth(i).locator('input[type="radio"]').first().check();
    }
    await page.getByRole('button', { name: 'See my ranked options' }).click();
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    await expect(page.getByText(/Ranked pathways/i)).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await assertNoSeriousA11yViolations(page, `${theme}/discover`);
  });
}
