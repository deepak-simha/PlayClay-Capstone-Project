import { expect, test, type Page, type Request } from '@playwright/test';

const BFF = 'http://localhost:3000';

/** Only remote hosts — ignore local paths that contain "PlayClay" in the folder name. */
function isForbiddenHost(url: string): boolean {
  try {
    const { hostname } = new URL(url);
    return /(playclay\.|amazonaws\.com|bedrock|cognito-identity)/i.test(hostname);
  } catch {
    return false;
  }
}

/** Synthetic fixtures (testdata seed playclay-capstone-synthetic-v1) — inlined for Playwright. */
const listPage = {
  statusCode: 1000,
  statusDescription: 'Success',
  total: 2,
  records: [
    {
      _id: 'synth-lead-001',
      lead_name: 'Sam Draft',
      company: 'Acme Synthetic Co',
      email: 'sam.draft@example.test',
      phone: '+1-555-0100',
      enquiry_source: 'Email',
      lead_status: 'New',
      owner: [{ owner_name: 'Rep Synthetic' }],
      created_date: '2026-12-15T15:18:33.597Z',
    },
  ],
};

const lead = listPage.records[0];

async function mockBff(page: Page): Promise<Request[]> {
  const captured: Request[] = [];
  page.on('request', (req) => captured.push(req));

  await page.route(`${BFF}/**`, async (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (url.includes('/v1/auth/login') && method === 'POST') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'ok',
          userName: 'rep.synthetic@example.test',
          organizationId: 'org-synth',
        }),
      });
      return;
    }
    if (url.includes('/v1/auth/session')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          authenticated: true,
          userName: 'rep.synthetic@example.test',
          organizationId: 'org-synth',
        }),
      });
      return;
    }
    if (url.includes('/v1/auth/logout')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'ok' }),
      });
      return;
    }
    if (url.includes(`/v1/leads/${lead._id}`) && method === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          statusCode: 1000,
          statusDescription: 'Success',
          records: [lead],
        }),
      });
      return;
    }
    if (url.includes('/v1/leads') && method === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(listPage),
      });
      return;
    }
    if (url.includes('/v1/activity')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          statusCode: 1000,
          statusDescription: 'Success',
          records: [],
        }),
      });
      return;
    }
    if (url.includes('/v1/analysis/')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'unavailable',
          message: 'Synthetic e2e — Bedrock not called',
        }),
      });
      return;
    }
    await route.fulfill({ status: 404, body: 'unmocked' });
  });

  return captured;
}

test.describe('E2E smoke (T24 / R23)', () => {
  test('sign-in → leads → details → analysis; browser never hits PlayClay/Bedrock', async ({
    page,
  }) => {
    const captured = await mockBff(page);

    await page.goto('/sign-in');
    await page.locator('input[formcontrolname="userName"]').fill('rep.synthetic@example.test');
    await page.locator('input[formcontrolname="password"]').fill('synthetic-password');
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page.getByRole('heading', { name: /list of leads/i })).toBeVisible();
    await expect(page.getByText('Sam Draft')).toBeVisible();

    await page.getByRole('link', { name: 'Sam Draft' }).click();
    await expect(page.getByRole('heading', { name: 'Sam Draft' })).toBeVisible();
    await expect(page.getByRole('link', { name: /analyse lead/i })).toBeVisible();

    await page.getByRole('link', { name: /analyse lead/i }).click();
    await expect(page.getByRole('heading', { name: /lead analysis/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Snapshot', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Fit', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Activity', exact: true })).toBeVisible();

    const forbidden = captured.filter((r) => isForbiddenHost(r.url()));
    expect(forbidden.map((r) => r.url())).toEqual([]);

    const bffHits = captured.filter((r) => r.url().startsWith(BFF));
    expect(bffHits.length).toBeGreaterThan(0);
  });

  test('sign-in failure shows API message (R2)', async ({ page }) => {
    await page.route(`${BFF}/v1/auth/login`, async (route) => {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({
          statusCode: 4001,
          statusDescription: 'Invalid credentials (synthetic)',
          message: 'Invalid credentials (synthetic)',
        }),
      });
    });

    await page.goto('/sign-in');
    await page.locator('input[formcontrolname="userName"]').fill('bad');
    await page.locator('input[formcontrolname="password"]').fill('bad');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByRole('alert')).toBeVisible();
  });
});
