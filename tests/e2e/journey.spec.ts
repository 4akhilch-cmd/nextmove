import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { mockApiRoutes } from './mocks';

test.describe('NextMove end-to-end journeys', () => {
  test('full demo-student journey across all 7 steps with zero GitHub network calls', async ({
    page,
  }) => {
    await mockApiRoutes(page, 'ai');
    let githubCalls = 0;
    await page.route('https://api.github.com/**', async (route) => {
      githubCalls += 1;
      await route.abort();
    });

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('NextMove');
    await expect(page.getByRole('status').first()).toContainText('AI: live');

    // Step 0: Class 10 static stream explainer
    await page.getByText('Just finished Class 10?').click();
    await expect(page.getByRole('link', { name: /NCERT Official Portal/i })).toHaveAttribute(
      'href',
      'https://ncert.nic.in/',
    );

    // Click "Try the demo student" -> loads Riya offline and lands on Skill gap
    await page.getByRole('button', { name: 'Try the demo student' }).click();
    const gapHeading = page.getByRole('heading', { level: 2, name: /Your skill gap for Backend/i });
    await expect(gapHeading).toBeVisible();
    await expect(gapHeading).toBeFocused();
    expect(githubCalls).toBe(0);
    await expect(page.getByRole('progressbar', { name: 'Ready' })).toBeVisible();
    await expect(page.getByText('Why this matters').first()).toBeVisible();

    // Check Profile via stepper shows recorded demo snapshot
    const stepper = page.getByRole('navigation', { name: 'Career plan steps' });
    await stepper.locator('[data-step="profile"]').click();
    await expect(page.getByText('@riya-codes-demo')).toBeVisible();
    await expect(page.getByText(/Recorded demo snapshot/i)).toBeVisible();

    // Navigate to Projects
    await stepper.locator('[data-step="projects"]').click();
    await expect(page.getByRole('heading', { level: 2, name: /Build one Backend/i })).toBeVisible();
    await expect(page.getByText('GitHub Issue Triage Bot')).toBeVisible();
    await page.getByRole('button', { name: 'Pick this project' }).first().click();
    await expect(page.getByText('Project added to your weekly plan.')).toBeVisible();

    // Step 4: Opportunities radar + Google Calendar links + Find live now
    await page.getByRole('button', { name: 'Next: Opportunities radar' }).click();
    await expect(
      page.getByRole('heading', { level: 2, name: 'Opportunities radar' }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: /Add to Google Calendar/i }).first(),
    ).toHaveAttribute('href', /calendar\.google\.com\/calendar\/render\?action=TEMPLATE/);
    await page.getByRole('button', { name: 'Find live now' }).click();
    await expect(page.getByText('Live search result, verify on the official site.')).toBeVisible();
    await expect(page.getByRole('link', { name: /lfx\.linuxfoundation\.org/i })).toHaveAttribute(
      'href',
      'https://lfx.linuxfoundation.org/tools/mentorship/',
    );

    // Step 5: Profile polish + Copy button
    await page.getByRole('button', { name: 'Next: Profile polish' }).click();
    await expect(
      page.getByRole('heading', { level: 2, name: 'Polish your public profile' }),
    ).toBeVisible();
    await expect(
      page.getByText('2nd-yr CSE student building tested Python & Flask APIs.'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Copy GitHub bio' }).click();
    await expect(page.getByText(/Copied github bio/i)).toBeVisible();

    // Step 6: This week — checkboxes, .ics download, check-in role switch approval, history
    await page.getByRole('button', { name: 'Next: This week plan' }).click();
    await expect(page.getByRole('heading', { level: 2, name: /This week/i })).toBeVisible();
    const firstTask = page.locator('input.task-checkbox').first();
    await firstTask.check();
    await expect(firstTask).toBeChecked();

    const icsDownloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Add week to calendar/i }).click();
    const icsDownload = await icsDownloadPromise;
    expect(icsDownload.suggestedFilename()).toMatch(/^nextmove-week-1\.ics$/);
    const icsPath = await icsDownload.path();
    const icsText = await readFile(icsPath, 'utf8');
    expect(icsText.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(icsText.trimEnd().endsWith('END:VCALENDAR')).toBe(true);

    // Check-in with role switch -> requires explicit approval
    await page.getByLabel('Exploring a new target role').check();
    await page.getByRole('button', { name: 'Plan next week' }).click();
    await expect(page.getByText('Skills that transfer')).toBeVisible();
    await expect(page.getByText('New gaps to cover')).toBeVisible();
    await page.getByRole('button', { name: /Approve switch to Full-Stack Developer/i }).click();
    await expect(
      page.getByText(/Switched target role to Full-Stack Developer/i).first(),
    ).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: /Week 2/i })).toBeVisible();
  });

  test('handles GitHub 404 error with Continue without GitHub path', async ({ page }) => {
    await mockApiRoutes(page, 'ai');
    await page.route('https://api.github.com/**', async (route) => {
      await route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Not Found' }),
      });
    });

    await page.goto('/');
    await page.getByRole('button', { name: 'Start with my profile' }).click();
    await page.getByLabel('GitHub username (optional)').fill('nonexistent-student-xyz');
    await page.getByRole('button', { name: 'Read public repos' }).click();
    await expect(page.getByText('Could not read that GitHub profile')).toBeVisible();
    await page.getByRole('button', { name: 'Continue without GitHub' }).click();
    await expect(page.getByText(/Continuing without GitHub/i)).toBeVisible();

    await page.getByRole('button', { name: 'Check my skill gap' }).click();
    await expect(page.getByRole('heading', { level: 2, name: /Your skill gap/i })).toBeVisible();
  });

  test('works completely in offline-fallback mode when AI is unavailable', async ({ page }) => {
    await mockApiRoutes(page, 'fallback');
    await page.goto('/');
    await expect(page.getByRole('status').first()).toContainText('AI: offline fallback');

    await page.getByRole('button', { name: 'Try the demo student' }).click();
    await expect(page.getByText('Curated fallback').first()).toBeVisible();
    await page.getByRole('button', { name: 'Next: Pick a project' }).click();
    await expect(page.getByText('Campus Events API')).toBeVisible();
    await page.getByRole('button', { name: 'Next: Opportunities radar' }).click();
    await page.getByRole('button', { name: 'Find live now' }).click();
    await expect(page.getByText('No live listings matched right now')).toBeVisible();
  });

  test('exports and re-imports JSON state cleanly', async ({ page }) => {
    await mockApiRoutes(page, 'ai');
    await page.goto('/');
    await page.getByRole('button', { name: 'Try the demo student' }).click();
    await expect(page.getByRole('heading', { level: 2, name: /Your skill gap/i })).toBeVisible();
    await page.getByRole('button', { name: 'Dismiss notification' }).click();

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export JSON' }).click();
    const download = await downloadPromise;
    const exportedPath = await download.path();
    expect(download.suggestedFilename()).toBe('nextmove-state.json');

    // Clear storage and reload to fresh landing screen
    await page.evaluate(() => {
      window.localStorage.clear();
    });
    await page.reload();
    await expect(page.getByRole('button', { name: 'Try the demo student' })).toBeVisible();

    // Import saved JSON file
    const chooserPromise = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Import JSON' }).click();
    const chooser = await chooserPromise;
    await chooser.setFiles(exportedPath);

    await expect(
      page.getByRole('heading', { level: 2, name: /Your skill gap for Backend/i }),
    ).toBeVisible();
    await expect(page.getByText('Imported your saved NextMove state.')).toBeVisible();
  });

  test('Class 10 journey: stage picker -> 10-question assessment -> choose stream -> skill gap continues', async ({
    page,
  }) => {
    await mockApiRoutes(page, 'ai');
    await page.goto('/');
    await page.getByRole('button', { name: 'Start with my profile' }).click();

    // Select Class 10 stage
    await page.getByLabel('Just finished Class 10').check();
    await page.getByRole('button', { name: 'Next: Discover your stream' }).click();

    await expect(
      page.getByRole('heading', { level: 2, name: /Discover your path/i }),
    ).toBeVisible();
    await expect(page.getByText(/You are here: Class 10 completed/i)).toBeVisible();

    // Answer all 10 assessment questions (hands-on + analytical mix)
    const fieldsets = page.locator('form[data-form="assessment"] fieldset');
    for (let i = 0; i < 10; i += 1) {
      await fieldsets.nth(i).locator('input[type="radio"]').first().check();
    }
    await page.getByRole('button', { name: 'See my ranked options' }).click();

    // Ranked options appear with fit %, honest trade-offs, and Gemini explanation
    await expect(page.getByText(/Ranked pathways/i)).toBeVisible();
    await expect(page.getByText(/% fit/).first()).toBeVisible();
    await expect(page.getByText('Why this fits').first()).toBeVisible();

    // Choose the top ranked stream -> carries into Skill gap and Projects
    await page.getByRole('button', { name: 'Choose this path' }).first().click();
    await expect(page.getByRole('heading', { level: 2, name: /Your skill gap/i })).toBeVisible();
    await page.getByRole('button', { name: 'Next: Pick a project' }).click();
    await expect(page.getByRole('heading', { level: 2, name: /Build one/i })).toBeVisible();
  });
});
