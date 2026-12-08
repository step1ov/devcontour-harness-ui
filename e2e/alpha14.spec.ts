// ui 0.1.0-alpha.14 in the browser (harness 0.1.0-alpha.85–.88, view
// revision 12): the agent-flow loop on the home screen — the state, the
// round of the limit, the blocking findings, the harness line and what the
// owner does (an agent question with the answer command, the round cap with
// the decision command, a stopped driver with the restart command) — and
// Health naming revision 12, in both themes, at 1280 and 390 px (playwright
// projects), with axe and no horizontal scroll. The views are the ones of
// tests/revision12.ts.
import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { agentLoops, revision12View } from '../tests/revision12.ts';

const axeOf = (page: Page) => new AxeBuilder({ page: page as never });

async function startCli(file: string) {
  const child = spawn(process.execPath, ['dist/lib/cli.js', '--lang', 'ru', '--view', file], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const url = await new Promise<string>((ok, fail) => {
    let out = '';
    child.stdout.on('data', (c) => {
      out += c;
      if (out.includes('\n')) ok(JSON.parse(out.split('\n')[0]!).url);
    });
    child.once('exit', (code) => fail(new Error(`cli exited ${code}`)));
  });
  return {
    url: url.replace(/\/?$/, '/'),
    stop: () =>
      new Promise<void>((ok) => {
        child.once('exit', () => ok());
        child.kill('SIGTERM');
      }),
  };
}

async function noScrollNoAxe(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, 'horizontal scroll').toBeLessThanOrEqual(0);
  const axe = await axeOf(page).analyze();
  const serious = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
}

/** Each view gets its own address: the same URL twice is not reloaded and shows the previous view. */
let viewSeq = 0;

async function withView<T>(v: unknown, run: (url: string) => Promise<T>): Promise<T> {
  const dir = mkdtempSync(join(tmpdir(), 'hui-e2e-a14-'));
  const file = join(dir, 'view.json');
  writeFileSync(file, JSON.stringify(v));
  const cli = await startCli(file);
  try {
    viewSeq++;
    return await run(cli.url);
  } finally {
    await cli.stop();
    const rmDir: string = dir;
    if (rmDir.startsWith(join(tmpdir(), 'hui-e2e-a14-')))
      rmSync(rmDir, { recursive: true, force: true });
  }
}

/** The marked harness line: a visible prefix and the warn border and background. */
async function markedLine(page: Page, prefix: string) {
  const flag = page.getByTestId('agent-loop').getByTestId('agent-line-flag');
  await expect(flag).toBeVisible();
  await expect(flag).toHaveText(prefix);
  const box = flag.locator('xpath=..');
  await expect(box).toHaveAttribute('data-status', 'blocked');
  const style = await box.evaluate((el) => {
    const s = getComputedStyle(el);
    return { width: s.borderLeftWidth, style: s.borderLeftStyle, bg: s.backgroundColor };
  });
  expect(style.width).toBe('3px');
  expect(style.style).toBe('solid');
  expect(style.bg).not.toBe('rgba(0, 0, 0, 0)');
}

const loop = (name: string) => {
  const v = revision12View('ru');
  v.agent = agentLoops(v.generatedAt)[name];
  return v;
};

for (const scheme of ['light', 'dark'] as const)
  test(`revision 12: the agent loop on the home screen and Health (${scheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.clock.setFixedTime(new Date('2026-11-19T12:05:00Z'));
    await withView(loop('question'), async (url) => {
      await page.goto(`${url}?view=${viewSeq}&lang=ru#/`);
      const panel = page.getByTestId('agent-loop');
      await expect(panel).toBeVisible();
      await expect(panel.getByTestId('agent-state')).toHaveAttribute('data-state', 'owner');
      await expect(panel.getByTestId('agent-question')).toContainText('Grid or carousel');
      await expect(panel.getByTestId('agent-answer-command')).toContainText('--answer');
      await expect(panel.getByTestId('agent-answers-command')).toContainText(
        '--owner-answers <файл ответов>',
      );
      await markedLine(page, 'Нужно решение владельца:');
      await noScrollNoAxe(page);

      await page.goto(`${url}?view=${viewSeq}&lang=ru#/health`);
      await expect(page.getByTestId('health-versions')).toContainText('ревизия 12');
    });
    await withView(loop('cap'), async (url) => {
      await page.goto(`${url}?view=${viewSeq}&lang=ru#/`);
      const panel = page.getByTestId('agent-loop');
      await expect(panel.getByTestId('agent-round')).toHaveText('Раунд 3 из 3');
      await expect(panel.getByTestId('agent-blocking')).toContainText('2');
      await expect(panel.getByTestId('agent-line')).toContainText('--continue-round');
      await expect(panel.getByTestId('agent-decide-command')).toBeVisible();
      await markedLine(page, 'Нужно решение владельца:');
      await noScrollNoAxe(page);
    });
    await withView(loop('targetMoved'), async (url) => {
      await page.goto(`${url}?view=${viewSeq}&lang=en#/`);
      const panel = page.getByTestId('agent-loop');
      await expect(panel.getByTestId('agent-decide-command')).toContainText(
        '[<flag from the line, if any>]',
      );
      await markedLine(page, 'The owner must act:');
      await noScrollNoAxe(page);
    });
    await withView(loop('stopped'), async (url) => {
      await page.goto(`${url}?view=${viewSeq}&lang=en#/`);
      const panel = page.getByTestId('agent-loop');
      await expect(panel.getByTestId('agent-driver')).toHaveText('driver not running');
      await expect(panel.getByTestId('agent-restart-command')).toContainText('harness agent drive');
      await markedLine(page, 'The driver is not running:');
      await noScrollNoAxe(page);
    });
  });

test('revision 11: no agent panel on the home screen', async ({ page }) => {
  const v = revision12View('ru');
  v.viewRevision = 11;
  delete v.agent;
  await withView(v, async (url) => {
    await page.goto(`${url}?view=${viewSeq}&lang=ru#/`);
    await expect(page.getByTestId('hero')).toBeVisible();
    await expect(page.getByTestId('agent-loop')).toHaveCount(0);
  });
});
