// Append a recognizable QA label without changing the browser's device profile.
export async function qaAgent(browser) {
  const tab = await browser.newPage();
  try {
    return {
      userAgent:
        (await tab.evaluate(() => navigator.userAgent)) + " ATS-QA/2.0",
    };
  } finally {
    await tab.close();
  }
}
