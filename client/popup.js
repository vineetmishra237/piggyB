// Extension client: wallets only exist inside web pages, so run the wallet call
// in the active tab's own JavaScript world.
startPiggyApp(async (request) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      world: 'MAIN',
      func: Piggy.walletCall,
      args: [request],
    });
    return result;
  } catch {
    return { error: 'Open any regular website (https) in this tab, then try again.' };
  }
});
