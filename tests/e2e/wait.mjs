// Waits for a condition in the page without Playwright's waitForFunction, which evaluates
// a string in the page and so is blocked by a Content-Security-Policy without
// 'unsafe-eval' (as on these sites). page.evaluate goes through the DevTools protocol.

/**
 * Poll a page function until it returns a truthy value.
 *
 * :param page: The Playwright page.
 * :param fn: A function evaluated in the page.
 * :param options: {timeout (ms, default 30000), interval (ms, default 250), message, arg (passed to fn)}.
 * :return: The truthy value.
 * :raises Error: When the timeout passes first.
 */
export async function waitUntil(page, fn, options = {}) {
  const timeout = options.timeout ?? 30000;
  const interval = options.interval ?? 250;
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const value = await page.evaluate(fn, options.arg).catch(() => null);
    if (value) {
      return value;
    }
    await page.waitForTimeout(interval);
  }
  throw new Error(options.message || `Condition not met within ${timeout} ms`);
}
