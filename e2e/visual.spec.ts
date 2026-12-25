import type { Page } from '@playwright/test';

import { expect, expectPage, settle, test } from './fixtures/test';
import {
  LARGE_FLIGHT_ID,
  SMALL_FLIGHT_ID,
  PLAYOFF_FLIGHT_ID,
  SMALL_PLAYOFF_FLIGHT_ID,
  LARGE_TOURNAMENT_ID,
  UPCOMING_TOURNAMENT_ID,
} from './fixtures/large-league';
import { golfers, tournamentData } from './fixtures/league';
import { Golfer, GolferAffiliation } from '../src/app/shared/golfer.model';

/**
 * Full-page screenshots of the main pages, in every project of
 * playwright.config.ts (desktop and mobile, light and dark). Data comes from
 * e2e/fixtures/league.ts. Update the baselines with
 * `npm run e2e -- --update-snapshots` after an intended visual change.
 */

test.describe('public pages', () => {
  test('home', async ({ page }) => {
    await expectPage(page, '/', 'home');
  });

  test('home rules tab', async ({ page, isMobile }) => {
    // The Rules tab is for phones; a laptop shows rules and officers from the header
    test.skip(!isMobile, 'phones only');
    await expectPage(page, '/?tab=rules', 'home-rules-tab');
  });

  test('login', async ({ page }) => {
    await expectPage(page, '/auth/login', 'login');
  });

  test('maintenance', async ({ page }) => {
    await expectPage(page, '/maintenance', 'maintenance');
  });

  test('golfer search', async ({ page }) => {
    await expectPage(page, '/golfer-search', 'golfer-search');
  });

  test('golfer home', async ({ page }) => {
    // The small scoring-to-par radar chart shows or hides its scale labels
    // depending on its size when Chart.js first draws it, which varies with load
    await expectPage(page, '/golfer?id=1', 'golfer-home', {
      mask: [page.locator('p-chart[type="radar"]')],
    });
  });

  test('flight home', async ({ page }) => {
    await expectPage(page, '/flight?id=1', 'flight-home');
  });

  test('flight full season', async ({ page }) => {
    await page.goto('/flight?id=1');
    await settle(page);
    // Laptops show the grid; phones pick a team and list its season
    await page.getByText('Full season', { exact: true }).click();
    await settle(page);
    await expect(page).toHaveScreenshot('flight-full-season.png', { fullPage: true });
  });

  test('flight highlights', async ({ page, isMobile }) => {
    // Phones show them under the standings
    await page.goto('/flight?id=1&tab=standings');
    await settle(page);
    if (isMobile) {
      await expect(page).toHaveScreenshot('flight-standings-tab.png', { fullPage: true });
    }
    await page.getByRole('button', { name: 'See all' }).click();
    await expect(page.getByRole('complementary')).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('flight-highlights.png');
  });

  test('flight scorecard drawer', async ({ page }) => {
    await page.goto('/flight?id=1');
    await settle(page);
    // This week isn't played yet: go back one
    await page.getByRole('button', { name: 'Previous week' }).click();
    await expect(page.getByRole('combobox', { name: 'Week' })).toContainText('Week 6');
    await page
      .getByRole('link', { name: /^Scorecard: / })
      .first()
      .click();
    await expect(page).toHaveURL(/[?&]match=\d+/);
    await expect(page.getByRole('complementary')).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('flight-scorecard-drawer.png');
  });

  for (const [id, teams] of [
    [LARGE_FLIGHT_ID, 12],
    [SMALL_FLIGHT_ID, 5],
  ]) {
    test(`flight with ${teams} teams`, async ({ page }) => {
      await expectPage(page, `/flight?id=${id}`, `flight-${teams}-teams`);
    });
  }

  for (const [id, teams] of [
    [PLAYOFF_FLIGHT_ID, 8],
    [SMALL_PLAYOFF_FLIGHT_ID, 4],
  ]) {
    test(`playoffs with ${teams} teams`, async ({ page }) => {
      await expectPage(page, `/flight?id=${id}`, `playoffs-${teams}-teams`);
    });
  }

  test('flights fit a laptop window without page scrolling', async ({ page, isMobile }) => {
    test.skip(isMobile, 'phones scroll');
    await page.setViewportSize({ width: 1440, height: 800 });
    for (const id of [LARGE_FLIGHT_ID, SMALL_FLIGHT_ID, PLAYOFF_FLIGHT_ID]) {
      await page.goto(`/flight?id=${id}`);
      await settle(page);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollHeight - document.documentElement.clientHeight,
      );
      expect(overflow, `flight ${id} scrolls the page`).toBeLessThanOrEqual(0);
    }
  });

  test('golfer list filters survive opening a golfer and going back', async ({ page }) => {
    await page.goto('/golfer-search');
    await settle(page);
    await page.getByRole('searchbox', { name: 'Search by name' }).fill('al');
    await expect(page).toHaveURL(/[?&]q=al/);
    const first = page.locator('tbody a[data-row-link]').first();
    const name = await first.textContent();
    await first.click();
    await expect(page).toHaveURL(/\/golfer\?id=/);
    await page.goBack();
    await expect(page.getByRole('searchbox', { name: 'Search by name' })).toHaveValue('al');
    await expect(page.locator('tbody a[data-row-link]').first()).toHaveText(name!);
  });

  test('team home', async ({ page }) => {
    await expectPage(page, '/flight-team?id=1', 'team-home');
  });

  test('team with 11 golfers', async ({ page }) => {
    await expectPage(page, '/flight-team?id=201', 'team-11-golfers');
  });

  test('team schedule opens the scorecard', async ({ page, isMobile }) => {
    test.skip(isMobile, 'the drawer is the same as on the flight page');
    await page.goto('/flight-team?id=1');
    await settle(page);
    // Played rows open the scorecard; this week's, not played yet, has no link
    await page.getByRole('link', { name: /^Scorecard: week 1,/ }).click();
    await expect(page).toHaveURL(/[?&]match=\d+/);
    await expect(page.getByRole('complementary')).toBeVisible();
    await expect(page.getByRole('link', { name: /^Scorecard: week 7,/ })).toHaveCount(0);
  });

  test('teams fit a laptop window without page scrolling', async ({ page, isMobile }) => {
    test.skip(isMobile, 'phones scroll');
    await page.setViewportSize({ width: 1440, height: 800 });
    for (const id of [1, 201]) {
      await page.goto(`/flight-team?id=${id}`);
      await settle(page);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollHeight - document.documentElement.clientHeight,
      );
      expect(overflow, `team ${id} scrolls the page`).toBeLessThanOrEqual(0);
    }
  });

  test('print a match scorecard', async ({ page, isMobile }) => {
    await fillPrintScorecard(page);
    if (isMobile) {
      await page.getByRole('tab', { name: 'Card' }).click();
    }
    await expect(page.getByText('Updates as you choose')).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('flight-scorecard-print-page.png', { fullPage: true });
  });

  test('flight match scorecard', async ({ page }) => {
    await expectPage(page, '/flight-scorecard?flight_id=1', 'flight-scorecard');
  });

  test('print a scorecard for any golfers', async ({ page, isMobile }) => {
    await fillAnyGolferScorecard(page, ['Alex Carter', 'Harper Kim', 'Avery Stone']);
    // A handicap changed for the card: highlighted, with the calculated one and a reset
    const handicap = page.getByRole('spinbutton', { name: 'Handicap for golfer 3' });
    await handicap.fill('12');
    await handicap.blur();
    await expect(page.getByText(/calculated handicap is/)).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('any-golfer-scorecard-page.png', { fullPage: true });
    if (isMobile) {
      await page.getByRole('tab', { name: 'Card' }).click();
      await settle(page);
      await expect(page).toHaveScreenshot('any-golfer-scorecard-card.png', { fullPage: true });
    }
  });

  test('tournament home', async ({ page }) => {
    await expectPage(page, '/tournament?id=1', 'tournament-home');
  });

  test('tournament team scorecard', async ({ page }) => {
    await page.goto('/tournament?id=1');
    await settle(page);
    // The leader's scorecard shows first; a row opens another team's
    await page.getByRole('link', { name: /^Short Game Society, position/ }).click();
    await expect(page).toHaveURL(/[?&]team=\d+/);
    await expect(page.getByRole('heading', { name: 'Short Game Society' })).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('tournament-team-scorecard.png', { fullPage: true });
  });

  test('tournament with 15 teams', async ({ page }) => {
    await expectPage(page, `/tournament?id=${LARGE_TOURNAMENT_ID}`, 'tournament-15-teams');
  });

  test('tournament before it is played', async ({ page }) => {
    await expectPage(page, `/tournament?id=${UPCOMING_TOURNAMENT_ID}`, 'tournament-upcoming');
  });

  test('tournaments fit a laptop window without page scrolling', async ({ page, isMobile }) => {
    test.skip(isMobile, 'phones scroll');
    await page.setViewportSize({ width: 1440, height: 800 });
    for (const id of [1, LARGE_TOURNAMENT_ID, UPCOMING_TOURNAMENT_ID]) {
      await page.goto(`/tournament?id=${id}`);
      await settle(page);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollHeight - document.documentElement.clientHeight,
      );
      expect(overflow, `tournament ${id} scrolls the page`).toBeLessThanOrEqual(0);
    }
  });

  test('sign-ups list', async ({ page }) => {
    // The old flight sign-up page redirects here
    await expectPage(page, '/flight-signup', 'signups-list');
    await expect(page).toHaveURL(/\/signups\?type=flights$/);
  });

  test('sign-ups form', async ({ page }) => {
    await expectPage(page, '/signups?tournament=2', 'signups-form');
  });
});

/**
 * Clicks the middle of a header menu item's row, where a user taps on a phone
 * (the whole row must respond, not just the label: #332). An item's `<li>`
 * also holds its open submenu, so this clicks its own row, not the `<li>`.
 *
 * Then it waits for the menu's animations to finish. A submenu animates open,
 * and Playwright, clicking an item in it before it settles, retried and
 * scrolled the page to bring the item into view; the menu then took focus
 * back and the page stayed scrolled 15px (#356). An animation the click cut
 * short (a submenu closing) counts as done too.
 */
/** Waits for every animation on the page, such as a menu or drawer opening. */
async function animationsDone(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await Promise.allSettled(document.getAnimations().map((a) => a.finished));
  });
}

/** Opens the home page and the bar's menu `menu`, or on phones the menu drawer (role complementary). */
async function openMenu(page: Page, isMobile: boolean, menu: string): Promise<void> {
  await page.goto('/');
  await settle(page);
  await page.getByRole('button', { name: isMobile ? 'Menu' : menu, exact: true }).click();
  await expect(isMobile ? page.getByRole('complementary') : page.getByRole('menu')).toBeVisible();
  await animationsDone(page);
}

/** Clicks `name` in the open menu or drawer. */
async function clickMenuItem(page: Page, name: string): Promise<void> {
  await page
    .getByRole('menuitem', { name, exact: true })
    .or(page.getByRole('complementary').getByRole('button', { name, exact: true }))
    .click();
}

test.describe('header', () => {
  test('help menu', async ({ page, isMobile }) => {
    await openMenu(page, isMobile, 'Help');
    await expect(page.getByText('Contact the webmaster')).toBeVisible();
    await expect(page).toHaveScreenshot('header-menu.png');
  });

  test('menus work by keyboard and give focus back when they close', async ({ page, isMobile }) => {
    await page.goto('/');
    await settle(page);
    const trigger = page.getByRole('button', { name: isMobile ? 'Menu' : 'Help', exact: true });
    await trigger.focus();
    await page.keyboard.press('Enter');
    if (isMobile) {
      await expect(page.getByRole('complementary')).toBeVisible();
    } else {
      await expect(page.getByRole('menu')).toBeFocused();
      await page.keyboard.press('ArrowDown');
      await expect(page.locator('.p-menu-item.p-focus')).toHaveText('Rules and bylaws');
    }
    await page.keyboard.press('Escape');
    await expect(isMobile ? page.getByRole('complementary') : page.getByRole('menu')).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('register golfer dialog', async ({ page }) => {
    await page.goto('/signups');
    await settle(page);
    await page.getByRole('button', { name: 'Register new golfer' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await settle(page);
    // A scrolled page fails the screenshot too, but this says why
    expect(await page.evaluate(() => scrollY), 'page scrolled while opening the dialog').toBe(0);
    await expect(page).toHaveScreenshot('register-golfer-dialog.png');
  });

  for (const [item, name, screenshot] of [
    ['Pay league dues', 'Pay league dues', 'pay-dues-dialog'],
    ['Pay tournament entry fees', 'Pay tournament entry fees', 'pay-entry-fees-dialog'],
  ]) {
    test(`${name.toLowerCase()} dialog`, async ({ page, isMobile }) => {
      // PayPal's SDK is blocked here: stand in a box where its buttons render.
      // PayPalSdkService uses a `paypal` that is already there, so it loads no config
      await page.addInitScript(() => {
        (window as unknown as { paypal: unknown }).paypal = {
          Buttons: () => ({
            render: (el: HTMLElement) => {
              el.innerHTML =
                '<div style="border:1px dashed #94a3b8;border-radius:8px;padding:14px;text-align:center;font-size:14px">PayPal buttons</div>';
              return Promise.resolve();
            },
          }),
        };
      });
      await openMenu(page, isMobile, 'Payments');
      await clickMenuItem(page, item);
      const dialog = page.getByRole('dialog', { name });
      await expect(dialog).toBeVisible();
      if (item === 'Pay tournament entry fees') {
        await dialog.getByRole('combobox', { name: 'Tournament' }).click();
        await page.getByRole('option').first().click();
      }
      await expect(dialog.getByText('PayPal buttons')).toBeVisible();
      await settle(page);
      await expect(page).toHaveScreenshot(`${screenshot}.png`);
    });
  }
});

test.describe('admin menu', () => {
  test.use({ loggedIn: true });

  test('admin menu', async ({ page, isMobile }) => {
    await openMenu(page, isMobile, 'Admin');
    // The drawer lists everything: scroll to its Admin group
    await page.getByText('Season setup').scrollIntoViewIfNeeded();
    await expect(page.getByText('Season setup')).toBeVisible();
    await expect(page).toHaveScreenshot('header-admin-menu.png');
  });
});

test.describe('highlights for officers', () => {
  test.use({ loggedIn: true });

  test('flight highlights dialog', async ({ page }) => {
    await page.goto('/flight?id=1&tab=standings');
    await settle(page);
    await page.getByRole('button', { name: 'Manage' }).click();
    await expect(page.getByRole('dialog', { name: 'Highlights' })).toBeVisible();
    await page.getByLabel('Kudos').fill('Closest to the pin on 7 this week: Jamie Ortiz');
    await settle(page);
    await expect(page).toHaveScreenshot('flight-highlights-dialog.png');
  });
});

test.describe('playoff seeds for officers', () => {
  test.use({ loggedIn: true });

  test('seeds dialog', async ({ page }) => {
    await page.goto(`/flight?id=${SMALL_PLAYOFF_FLIGHT_ID}&tab=bracket`);
    await settle(page);
    await page.getByRole('button', { name: 'Seeds' }).click();
    const dialog = page.getByRole('dialog', { name: 'Seeds' });
    await expect(dialog).toBeVisible();
    // Two teams with seed 2: Save waits until it's fixed
    const seed = dialog.getByLabel('Links Legends', { exact: true });
    await seed.fill('2');
    await seed.blur();
    await expect(page.getByText('Two teams have seed 2')).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('playoff-seeds-dialog.png');
  });
});

test.describe('rules dialog', () => {
  test('opened from a link', async ({ page }) => {
    await page.goto('/?rules=league-wide-rules');
    await expect(page.getByRole('dialog', { name: 'Rules and bylaws' })).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('rules-dialog.png');
  });
});

/** Opens scorecard entry and generates week 6's first match's scorecard. */
/** Picks an option (by label, or by position) in the select named `name`. */
async function pickOption(page: Page, name: string, option: RegExp | number): Promise<void> {
  await page.getByRole('combobox', { name, exact: true }).click();
  const options = page.getByRole('option');
  await (
    typeof option === 'number' ? options.nth(option) : options.filter({ hasText: option })
  ).click();
  await expect(page.getByRole('listbox')).toHaveCount(0);
}

/** Opens the print page and picks week 6's first match and golfers: the card fills in. */
async function fillPrintScorecard(page: Page): Promise<void> {
  await page.goto('/flight-scorecard?flight_id=1');
  await settle(page);
  await pickOption(page, 'Week', /^6:/);
  await pickOption(page, 'Match', 0);
  for (const name of ['Team 1 Golfer 1', 'Team 1 Golfer 2', 'Team 2 Golfer 1', 'Team 2 Golfer 2']) {
    await pickOption(page, name, name.endsWith('1') ? 0 : 1);
  }
  await expect(page.getByText('Handicap', { exact: false }).first()).toBeAttached();
  await settle(page);
  await page.mouse.move(0, 0);
}

/**
 * Opens the any-golfers card (#409) and picks `names`, each on the white tees but Harper Kim on
 * the red: the card fills in.
 */
async function fillAnyGolferScorecard(page: Page, names: string[]): Promise<void> {
  await page.goto('/scorecard');
  await settle(page);
  await pickOption(page, 'Course', 0);
  for (const [i, name] of names.entries()) {
    if (i > 0) {
      await page.getByRole('button', { name: 'Add golfer' }).click();
    }
    await pickOption(page, `Golfer ${i + 1}`, new RegExp(`^${name}$`));
    if (name === 'Harper Kim') {
      await pickOption(page, `Tees for golfer ${i + 1}`, /^Red$/);
    }
  }
  await expect(page.getByText('Updates as you choose')).toBeAttached();
  await settle(page);
  await page.mouse.move(0, 0);
}

async function generateScorecard(page: Page): Promise<void> {
  await page.goto('/flight-scorecard/edit?flight_id=1');
  await settle(page);

  /** Picks an option (by label, or by position) in the select named `name`. */
  const pick = async (name: string, option: RegExp | number) => {
    await page.getByRole('combobox', { name, exact: true }).click();
    const options = page.getByRole('option');
    await (
      typeof option === 'number' ? options.nth(option) : options.filter({ hasText: option })
    ).click();
    await expect(page.getByRole('listbox')).toHaveCount(0);
  };
  await pick('Week', /^6:/);
  // Picking a match asks for its golfers; the card fills in once all four are picked
  await page.getByRole('button', { name: /^Birdie Hunters/ }).click();
  const golfers = page.getByRole('dialog', { name: 'Golfers, tees and handicaps' });
  await expect(golfers).toBeVisible();
  await pick('Team 1 Golfer 1', 0);
  await pick('Team 1 Golfer 2', 1);
  await pick('Team 2 Golfer 1', 0);
  await pick('Team 2 Golfer 2', 1);
  await expect(golfers.getByLabel(/^Handicap /)).toHaveCount(4);
  await golfers.getByRole('button', { name: 'Done' }).click();
  await expect(golfers).toBeHidden();
  await settle(page);
  // The button's ripple
  await page.mouse.move(0, 0);
}

/**
 * Enters the first `holes` holes for all four golfers: typed into the grid on a laptop, and with
 * the plus button (par, plus one for every other golfer) hole by hole on a phone.
 */
async function enterFlightScores(page: Page, isMobile: boolean, holes: number): Promise<void> {
  const golfers = ['Alex Carter', 'Blair Nguyen', 'Gray Sullivan', 'Harper Kim'];
  const pars = [4, 4, 3, 5, 4, 4, 3, 4, 5];
  for (let hole = 1; hole <= holes; hole++) {
    for (const [i, golfer] of golfers.entries()) {
      const extra = (hole + i) % 3 === 0 ? 1 : 0;
      if (isMobile) {
        const plus = page.getByRole('button', { name: `One more for ${golfer}` });
        for (let n = 0; n <= extra; n++) await plus.click();
      } else {
        await page
          .getByRole('spinbutton', { name: `${golfer}, hole ${hole}` })
          .fill(String(pars[hole - 1] + extra));
      }
    }
    if (isMobile && hole < 9) {
      await page.getByRole('button', { name: 'Next hole' }).click();
    }
  }
  await page.locator('body').click({ position: { x: 1, y: 1 } }); // blur, no caret
}

/** Opens tournament score entry, picks the tournament, and picks the team from the list. */
async function openTournamentScorecard(page: Page, tournament: string, team: string) {
  await page.goto('/tournament/scores');
  await settle(page);
  await page.getByRole('combobox', { name: 'Tournament' }).click();
  await page.getByRole('option').filter({ hasText: tournament }).click();
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await settle(page);
  await page.getByRole('button', { name: new RegExp(`^${team}`) }).click();
  await settle(page);
  await page.mouse.move(0, 0);
}

/** The Spring Classic with Short Game Society not posted yet, for best-ball entry. */
async function unpostShortGameSociety(page: Page): Promise<void> {
  await page.route('https://api.e2e.test/tournaments/1', (route) =>
    route.fulfill({
      json: {
        ...tournamentData,
        teams: tournamentData.teams.map((t) =>
          t.name === 'Short Game Society' ? { ...t, rounds: [] } : t,
        ),
      },
    }),
  );
}

/**
 * Enters the first `holes` holes for everyone on the tournament card: typed into the grid on a
 * laptop, and with the plus button hole by hole on a phone.
 */
async function enterTournamentScores(
  page: Page,
  isMobile: boolean,
  names: string[],
  holes: number,
): Promise<void> {
  const pars = [4, 4, 3, 5, 4, 4, 3, 4, 5];
  for (let hole = 1; hole <= holes; hole++) {
    for (const [i, name] of names.entries()) {
      const extra = (hole + i) % 3 === 0 ? 1 : 0;
      if (isMobile) {
        const plus = page.getByRole('button', { name: `One more for ${name}` });
        for (let n = 0; n <= extra; n++) await plus.click();
      } else {
        await page
          .getByRole('spinbutton', { name: `${name}, hole ${hole}` })
          .fill(String(pars[hole - 1] + extra));
      }
    }
    if (isMobile && hole < 9) {
      await page.getByRole('button', { name: 'Next hole' }).click();
    }
  }
  await page.locator('body').click({ position: { x: 1, y: 1 } }); // blur, no caret
}

/** The qualifying scores page, with a new golfer (no index yet) picked. */
async function openQualifying(page: Page): Promise<void> {
  const newGolfer: Golfer = {
    id: 99,
    name: 'Riley Novak',
    affiliation: GolferAffiliation.APL_EMPLOYEE,
  };
  // Every fixture golfer has an index: add one without, for this page only
  await page.route('https://api.e2e.test/golfers/info', (route) =>
    route.fulfill({ json: [...golfers, newGolfer] }),
  );
  await page.goto('/golfer/qualifying');
  await settle(page);
  await page.getByRole('combobox', { name: 'Golfer' }).click();
  await page.getByRole('searchbox').fill('Riley');
  await page.getByRole('option', { name: 'Riley Novak' }).click();
  await expect(page.getByRole('heading', { name: /^(Round 1|Official)/ }).first()).toBeVisible();
}

test.describe('logged-in pages', () => {
  test.use({ loggedIn: true });

  test('flight scorecard entry', async ({ page }) => {
    await generateScorecard(page);
    await expect(page).toHaveScreenshot('flight-scorecard-edit.png', { fullPage: true });
  });

  test('flight scorecard entry, score out of range', async ({ page }) => {
    await generateScorecard(page);
    // Before any score: a hint, not an error (#345)
    await expect(
      page.getByText(/^\s*Enter a score for every hole to post/).locator('visible=true'),
    ).toBeVisible();

    const holes = page.getByRole('spinbutton', { name: /, hole \d+$/ });
    await holes.nth(0).fill('5');
    await holes.nth(1).fill('12');
    await expect(holes.nth(1)).toHaveAttribute('aria-invalid', 'true');
    await expect(
      page.getByText('Check the outlined hole scores').locator('visible=true'),
    ).toBeVisible();
    await page.locator('body').click({ position: { x: 1, y: 1 } }); // blur, no caret
    await expect(page).toHaveScreenshot('flight-scorecard-out-of-range.png', { fullPage: true });
  });

  test('flight scorecard entry, match so far', async ({ page, isMobile }) => {
    await generateScorecard(page);
    await enterFlightScores(page, isMobile, 5);
    await expect(page.getByText('Thru 5').locator('visible=true')).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('flight-scorecard-so-far.png', { fullPage: true });
  });

  test('flight scorecard entry, restored on this device', async ({ page, isMobile }) => {
    await generateScorecard(page);
    await enterFlightScores(page, isMobile, 5);
    // The tab is closed and opened again: picking the match puts back its golfers and scores
    await page.goto('/flight-scorecard/edit?flight_id=1');
    await settle(page);
    await page.getByRole('combobox', { name: 'Week', exact: true }).click();
    await page.getByRole('option').filter({ hasText: /^6:/ }).click();
    await page.getByRole('button', { name: /^Birdie Hunters/ }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByText('Restored 20 scores saved on this device')).toBeVisible();
    await settle(page);
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot('flight-scorecard-restored.png', { fullPage: true });
  });

  test('flight scorecard entry, every hole in', async ({ page, isMobile }) => {
    await generateScorecard(page);
    await enterFlightScores(page, isMobile, 9);
    if (isMobile) {
      await page.getByRole('link', { name: 'Review' }).click();
    }
    await expect(page.getByText('Final').locator('visible=true')).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('flight-scorecard-final.png', { fullPage: true });
  });

  test('tournament scorecard, posted', async ({ page }) => {
    await openTournamentScorecard(page, 'Spring Classic', 'The Long Hitters');
    await expect(page).toHaveScreenshot('tournament-scorecard-posted.png', { fullPage: true });
  });

  test('tournament scorecard entry', async ({ page, isMobile }) => {
    await openTournamentScorecard(page, 'Summer Scramble', 'Fairway Friends');
    await enterTournamentScores(page, isMobile, ['Fairway Friends'], 3);
    await expect(page.getByText('Thru 3').locator('visible=true')).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('tournament-scorecard-entry.png', { fullPage: true });
  });

  test('tournament scorecard entry, best ball', async ({ page, isMobile }) => {
    await unpostShortGameSociety(page);
    await openTournamentScorecard(page, 'Spring Classic', 'Short Game Society');
    const names = tournamentData.teams
      .find((t) => t.name === 'Short Game Society')!
      .golfers.map((g) => g.golfer_name);
    await enterTournamentScores(page, isMobile, names, 5);
    await expect(page.getByText('Thru 5').locator('visible=true')).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('tournament-scorecard-best-ball.png', { fullPage: true });
  });

  test('tournament scorecard entry, playing handicaps', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'On a laptop the handicaps are in the grid');
    await unpostShortGameSociety(page);
    await openTournamentScorecard(page, 'Spring Classic', 'Short Game Society');
    await page.getByRole('button', { name: 'Handicaps' }).click();
    const dialog = page.getByRole('dialog', { name: 'Playing handicaps' });
    await dialog.getByRole('spinbutton').first().fill('30');
    await expect(dialog.getByText(/changed from/)).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('tournament-scorecard-handicaps.png');
  });

  test('qualifying scores', async ({ page, isMobile }) => {
    await openQualifying(page);
    const rounds: [string, string, string, number[], number[]][] = [
      [
        'Round 1',
        '04/11/2026',
        'Front Nine',
        [4, 4, 3, 5, 4, 4, 3, 5, 4],
        [6, 5, 4, 7, 6, 5, 4, 6, 5],
      ],
      [
        'Round 2',
        '04/18/2026',
        'Back Nine',
        [4, 4, 3, 5, 4, 4, 3, 5, 4],
        [5, 10, 4, 6, 6, 5, 3, 7, 5],
      ],
    ];
    for (const [name, date, nine, pars, scores] of rounds) {
      if (isMobile) {
        await page.getByRole('tab', { name }).click();
      }
      const round = page.getByRole('region', { name });
      const datePlayed = round.getByLabel('Date played');
      await datePlayed.clear();
      await datePlayed.pressSequentially(date);
      await datePlayed.press('Tab'); // closes the calendar, keeping the date
      await round.getByLabel('Course').fill('Fairway Hills');
      await round.getByLabel('Nine').fill(nine);
      await round.getByLabel('Tee', { exact: true }).fill('White');
      await round.getByRole('combobox', { name: 'Tee gender' }).click();
      await page.getByRole('option', { name: 'Men' }).click();
      await round.getByLabel('9-hole rating').fill('35.7');
      await round.getByLabel('9-hole slope').fill('123');
      for (const [i, par] of pars.entries()) {
        await round.getByRole('spinbutton', { name: `Hole ${i + 1} par` }).fill(String(par));
        await round
          .getByRole('spinbutton', { name: `Hole ${i + 1} score` })
          .fill(String(scores[i]));
      }
      await page.locator('body').click({ position: { x: 1, y: 1 } }); // blur, no caret
      await expect(round.getByText(/^\s*1\d\.\d\s*$/)).toBeVisible(); // the differential
    }
    await expect(page.getByText('Both rounds complete')).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('qualifying-scores.png', { fullPage: true });
  });

  test('qualifying scores: official index', async ({ page }) => {
    await openQualifying(page);
    await page.getByText('Official index', { exact: true }).click();
    await page.getByRole('spinbutton', { name: 'Handicap index' }).fill('12.4');
    await page.getByLabel('Comment').fill('GHIN 1234567');
    await page.locator('body').click({ position: { x: 1, y: 1 } });
    await expect(page.getByText('a differential of 6.2')).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('qualifying-scores-official-index.png', {
      fullPage: true,
    });
  });

  test('payment records: league dues', async ({ page }) => {
    // The old link redirects to the dues tab
    await expectPage(page, '/dues-payments', 'payment-records-dues');
  });

  test('payment records: entry fees', async ({ page }) => {
    await expectPage(page, '/fee-payments', 'payment-records-fees');
  });

  test('payment records: email unpaid', async ({ page }) => {
    await page.goto('/payment-records?type=dues');
    await settle(page);
    await page.getByRole('button', { name: 'Email unpaid' }).click();
    await expect(page.getByRole('dialog', { name: 'Email unpaid golfers' })).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('payment-records-email-unpaid.png');
  });

  test('payment records: edit a payment', async ({ page }) => {
    await page.goto('/payment-records?type=dues');
    await settle(page);
    await page
      .getByRole('button', { name: /^Edit / })
      .locator('visible=true')
      .first()
      .click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('payment-records-edit.png');
  });

  test('change a password', async ({ page }) => {
    await expectPage(page, '/auth/manage', 'change-password');
  });

  test('season setup', async ({ page }) => {
    await expectPage(page, '/season/setup', 'season-setup');
  });

  test('officer dialog', async ({ page, isMobile }) => {
    await page.goto(isMobile ? '/season/setup?tab=officers' : '/season/setup');
    await settle(page);
    await page.getByRole('button', { name: 'Edit Jordan Ellis' }).click();
    await expect(page.getByRole('dialog', { name: 'Edit officer' })).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('officer-dialog.png');
  });

  test('flight form', async ({ page }) => {
    await expectPage(page, '/flight/edit/1', 'flight-form');
  });

  test('tournament form', async ({ page }) => {
    await expectPage(page, '/tournament/edit/1', 'tournament-form');
  });

  test('new flight with errors', async ({ page }) => {
    await page.goto('/flight/create');
    await settle(page);
    await page.getByRole('button', { name: 'Create flight' }).locator('visible=true').click();
    await expect(page.getByText(/things to fix/).locator('visible=true')).toBeVisible();
    await page.locator('body').click({ position: { x: 1, y: 1 } }); // blur, no caret
    await settle(page);
    // Phones open the sections with errors, with Save fixed at the bottom
    await expect(page).toHaveScreenshot('flight-form-errors.png');
  });
});

/**
 * Printed scorecards (CSS `@media print`), on the desktop projects: league
 * members print the generated scorecard to take onto the course.
 */
test.describe('print', () => {
  test.use({ loggedIn: true });
  test.beforeEach(({ isMobile }) => {
    test.skip(isMobile, 'Scorecards are printed from a computer');
  });

  test('printed match scorecard', async ({ page }) => {
    await fillPrintScorecard(page);
    await page.emulateMedia({ media: 'print' });
    await settle(page);
    await expect(page).toHaveScreenshot('flight-scorecard-print.png', { fullPage: true });
  });

  test('printed scorecard for two teams of any golfers', async ({ page }) => {
    await fillAnyGolferScorecard(page, [
      'Alex Carter',
      'Harper Kim',
      'Avery Stone',
      'Jordan Ellis',
    ]);
    await page.getByRole('switch', { name: 'Play as two teams' }).click();
    await expect(page.getByText('Team 1', { exact: true }).first()).toBeAttached();
    await page.emulateMedia({ media: 'print' });
    await settle(page);
    await expect(page).toHaveScreenshot('any-golfer-scorecard-print.png', { fullPage: true });
  });

  test('generated scorecard', async ({ page }) => {
    await generateScorecard(page);
    await page.emulateMedia({ media: 'print' });
    await settle(page);
    await expect(page).toHaveScreenshot('flight-scorecard-edit-print.png', { fullPage: true });
  });
});
