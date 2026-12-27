// Page logic. Identical copies live in client/ and client-web/.
// Each client supplies callWallet(request), which runs Piggy.walletCall somewhere.
function startPiggyApp(callWallet) {
  const $ = (id) => document.getElementById(id);
  const STORAGE_KEY = 'piggy-address';
  const config = window.PIGGY_CONFIG;
  let address = localStorage.getItem(STORAGE_KEY);
  let piggy = null;
  let busy = false;
  let statusTimer;

  function setStatus(message, isError = false, keep = false) {
    clearTimeout(statusTimer);
    $('status').textContent = message;
    $('status').style.color = isError ? '#dc3545' : '#28a745';
    if (message && !keep && !isError) statusTimer = setTimeout(() => setStatus(''), 6000);
  }

  function show(id) {
    for (const view of ['wallet-disconnected', 'create-piggy-view', 'dashboard-view']) {
      $(view).classList.toggle('hidden', view !== id);
    }
  }

  function updateButtons() {
    for (const button of document.querySelectorAll('button')) button.disabled = busy;
    if (piggy) {
      const locked = piggy.secondsLeft > 0;
      $('withdrawBtn').disabled = busy || locked || piggy.balance === '0';
      $('breakBtn').disabled = busy || locked;
      $('emergencyBtn').disabled = busy || piggy.balance === '0';
    }
  }

  async function render() {
    $('wallet-address').classList.toggle('hidden', !address);
    $('disconnectBtn').classList.toggle('hidden', !address);
    $('wallet-balance').classList.toggle('hidden', !address);
    piggy = null;
    if (!address) return show('wallet-disconnected');
    $('wallet-address').textContent = `${address.slice(0, 6)}...${address.slice(-4)}`;

    // A failed balance lookup should not hide the piggy bank.
    const walletBalance = await Piggy.getWalletBalance(address).then(Piggy.formatApt, () => null);
    $('wallet-balance').textContent = walletBalance === null ? '' : `In wallet: ${walletBalance} APT`;

    piggy = await Piggy.getPiggy(address);
    if (!piggy) return show('create-piggy-view');

    const percent = Number((BigInt(piggy.balance) * 100n) / BigInt(piggy.goal));
    $('balance').textContent = `${Piggy.formatApt(piggy.balance)} APT`;
    $('goal-text').textContent = `Goal: ${Piggy.formatApt(piggy.balance)} of ${Piggy.formatApt(piggy.goal)} APT`
      + (percent >= 100 ? ' (reached!)' : '');
    $('progressBar').style.width = `${Math.min(percent, 100)}%`;
    const locked = piggy.secondsLeft > 0;
    $('lock-status').classList.toggle('hidden', !locked);
    $('lock-status').textContent = locked
      ? `🔒 Locked for ${(piggy.secondsLeft / 86400).toFixed(1)} more days` : '';
    const date = (seconds) => new Date(seconds * 1000).toLocaleDateString();
    const left = BigInt(piggy.goal) - BigInt(piggy.balance);
    $('stats').textContent = [
      left > 0n ? `${Piggy.formatApt(left)} APT to go` : null,
      `${piggy.deposits} deposit${piggy.deposits === 1 ? '' : 's'}`,
      `opened ${date(piggy.createdAt)}`,
      piggy.lastDepositAt ? `last saved ${date(piggy.lastDepositAt)}` : null,
    ].filter(Boolean).join(' · ');
    show('dashboard-view');
  }

  // Runs one user action at a time and reports whatever goes wrong.
  async function run(action) {
    if (busy) return;
    busy = true;
    updateButtons();
    try {
      if (!config.moduleAddress) throw new Error('The contract is not deployed yet. Run scripts/deploy.sh.');
      await action();
    } catch (error) {
      console.error(error);
      setStatus(Piggy.friendlyError(error), true);
    } finally {
      busy = false;
      updateButtons();
    }
  }

  async function send(name, args, done) {
    setStatus('Approve the transaction in your wallet...', false, true);
    const result = await callWallet({ network: config.network, from: address, payload: Piggy.payload(name, args) });
    if (result.error) throw new Error(result.error);
    $('tx-link').href = Piggy.explorerUrl(result.hash);
    $('tx-link').classList.remove('hidden');
    setStatus('Waiting for confirmation...', false, true);
    await Piggy.waitForTransaction(result.hash);
    await render();
    setStatus(done);
  }

  const on = (id, action) => $(id).addEventListener('click', () => run(action));

  on('connectBtn', async () => {
    const result = await callWallet({ network: config.network });
    if (result.error) throw new Error(result.error);
    address = result.address;
    localStorage.setItem(STORAGE_KEY, address);
    setStatus('');
    await render();
  });

  on('createBtn', () => send('create_piggy_bank',
    [Piggy.parseApt($('goalAmount').value), Piggy.parseDays($('lockDuration').value)], 'Piggy bank created! 🎉'));

  on('depositBtn', async () => {
    await send('deposit', [Piggy.parseApt($('depositAmount').value)], 'Deposit confirmed.');
    $('depositAmount').value = '';
  });

  on('withdrawBtn', async () => {
    await send('withdraw', [Piggy.parseApt($('withdrawAmount').value)], 'Withdrawal confirmed.');
    $('withdrawAmount').value = '';
  });

  on('breakBtn', async () => {
    if (!confirm('Withdraw everything and close your piggy bank?')) return;
    await send('break_piggy_bank', [], 'Piggy bank broken. All funds returned.');
  });

  on('emergencyBtn', async () => {
    if (!confirm('Withdraw everything now, ignoring any time lock?')) return;
    await send('emergency_withdraw_all', [], 'Emergency withdrawal confirmed.');
  });

  $('disconnectBtn').addEventListener('click', () => {
    address = null;
    localStorage.removeItem(STORAGE_KEY);
    $('tx-link').classList.add('hidden');
    setStatus('');
    render().then(updateButtons);
  });

  $('network').textContent = `Aptos ${config.network}`;
  run(render);
}
