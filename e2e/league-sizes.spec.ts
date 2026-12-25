import { expect, settle, test } from './fixtures/test';
import { LARGE_FLIGHT_ID, LARGE_TOURNAMENT_ID, SMALL_FLIGHT_ID } from './fixtures/large-league';

/**
 * Pages load with league-sized data (e2e/fixtures/large-league.ts). These check
 * content, not screenshots: the redesigned pages (#387) add screenshots of it.
 */
test.describe('league-sized data', () => {
  for (const [id, teams] of [
    [LARGE_FLIGHT_ID, 12],
    [SMALL_FLIGHT_ID, 5],
  ]) {
    test(`flight with ${teams} teams`, async ({ page }) => {
      await page.goto(`/flight?id=${id}`);
      await settle(page);
      await expect(page.locator('app-flight-standings tbody tr')).toHaveCount(teams);
    });
  }

  test('tournament with 15 teams and 60 golfers', async ({ page }) => {
    await page.goto(`/tournament?id=${LARGE_TOURNAMENT_ID}`);
    await settle(page);
    const leaderboard = page.locator('app-tournament-leaderboard');
    await expect(leaderboard.locator('tbody tr')).toHaveCount(15);
    await leaderboard.getByText('Golfers', { exact: true }).click();
    await expect(leaderboard.locator('tbody tr')).toHaveCount(60);
    await expect(page.locator('app-tournament-golfer-stats tbody tr')).toHaveCount(60);
  });

  test('team with 11 golfers', async ({ page }) => {
    await page.goto('/flight-team?id=201');
    await settle(page);
    await expect(page.locator('app-flight-statistics tbody tr')).toHaveCount(11);
  });
});
