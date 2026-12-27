// Chain and wallet helpers. Identical copies live in client/ and client-web/.
(function (root) {
  const OCTAS = 100000000n;
  const U64_MAX = 18446744073709551615n;

  const ABORTS = {
    2: ['E_PIGGY_BANK_NOT_EXISTS', 'You do not have a piggy bank yet.'],
    3: ['E_INSUFFICIENT_BALANCE', 'That is more than your piggy bank holds.'],
    5: ['E_PIGGY_BANK_ALREADY_EXISTS', 'You already have a piggy bank.'],
    6: ['E_INVALID_GOAL_AMOUNT', 'The goal must be above zero.'],
    7: ['E_PIGGY_BANK_LOCKED', 'Your piggy bank is still locked.'],
    10: ['E_INVALID_AMOUNT', 'The amount must be above zero.'],
  };

  function friendlyError(raw) {
    const text = String((raw && raw.message) || raw || 'Something went wrong.');
    if (/EINSUFFICIENT_BALANCE|INSUFFICIENT_BALANCE_FOR_TRANSACTION_FEE/.test(text)) {
      return 'Not enough APT in your wallet.';
    }
    // Only translate numeric codes when the abort came from this module.
    const code = /piggy_bank/.test(text) && text.match(/0x[0-9a-f]0([0-9a-f]{3})\b/i);
    for (const [num, [name, message]] of Object.entries(ABORTS)) {
      if (new RegExp('\\b' + name + '\\b').test(text)) return message;
      if (code && parseInt(code[1], 16) === Number(num)) return message;
    }
    return text;
  }

  // "1.5" -> "150000000", using integers only so nothing is lost to rounding.
  function parseApt(input) {
    const text = String(input).trim();
    const match = text.match(/^(\d*)(?:\.(\d{0,8}))?$/);
    if (!match || !(match[1] || match[2])) throw new Error('Enter an amount with at most 8 decimal places.');
    const octas = BigInt(match[1] || '0') * OCTAS + BigInt((match[2] || '').padEnd(8, '0'));
    if (octas <= 0n) throw new Error('The amount must be above zero.');
    if (octas > U64_MAX) throw new Error('That amount is too large.');
    return octas.toString();
  }

  function formatApt(octas) {
    const value = BigInt(octas);
    const fraction = (value % OCTAS).toString().padStart(8, '0').replace(/0+$/, '');
    return (value / OCTAS).toString() + (fraction ? '.' + fraction : '');
  }

  function parseDays(input) {
    const text = String(input).trim();
    if (text === '') return '0';
    if (!/^\d+$/.test(text) || Number(text) > 3650) throw new Error('Lock days must be a whole number from 0 to 3650.');
    return String(Number(text) * 86400);
  }

  const config = () => root.PIGGY_CONFIG;
  const functionId = (name) => `${config().moduleAddress}::piggy_bank::${name}`;

  async function view(name, args, typeArguments = []) {
    const response = await fetch(`${config().nodeUrl}/view`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        function: name.includes('::') ? name : functionId(name), type_arguments: typeArguments, arguments: args,
      }),
    });
    const body = await response.json();
    if (!response.ok) throw new Error(body.message || `Node error ${response.status}`);
    return body;
  }

  // Returns null when the address has no piggy bank.
  async function getPiggy(address) {
    const [exists] = await view('piggy_bank_exists', [address]);
    if (!exists) return null;
    const [info, [secondsLeft]] = await Promise.all([
      view('get_piggy_bank_info', [address]),
      view('get_time_until_unlock', [address]),
    ]);
    return {
      balance: info[0], goal: info[1], createdAt: Number(info[2]), lastDepositAt: Number(info[3]),
      deposits: Number(info[6]), secondsLeft: Number(secondsLeft),
    };
  }

  async function getWalletBalance(address) {
    const [octas] = await view('0x1::coin::balance', [address], ['0x1::aptos_coin::AptosCoin']);
    return octas;
  }

  const explorerUrl = (hash) => `https://explorer.aptoslabs.com/txn/${hash}?network=${config().network}`;

  async function waitForTransaction(hash, { attempts = 30, delay = 1000 } = {}) {
    for (let i = 0; i < attempts; i++) {
      const response = await fetch(`${config().nodeUrl}/transactions/by_hash/${hash}`);
      if (response.ok) {
        const tx = await response.json();
        if (tx.type !== 'pending_transaction') {
          if (!tx.success) throw new Error(tx.vm_status);
          return tx;
        }
      } else if (response.status !== 404 && response.status !== 429) {
        throw new Error(`Node error ${response.status} while checking the transaction.`);
      }
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
    throw new Error('Not confirmed yet. Check your wallet activity, then refresh.');
  }

  function payload(name, args = []) {
    return { function: functionId(name), typeArguments: [], functionArguments: args };
  }

  // Talks to an AIP-62 wallet. Must stay self-contained: the extension injects
  // this function's source into the active web page.
  async function walletCall(request) {
    try {
      const wallets = [];
      const api = { register: (...added) => { wallets.push(...added); return () => {}; } };
      const onRegister = (event) => event.detail(api);
      window.addEventListener('wallet-standard:register-wallet', onRegister);
      window.dispatchEvent(new CustomEvent('wallet-standard:app-ready', { detail: api }));
      await new Promise((resolve) => setTimeout(resolve, 300));
      window.removeEventListener('wallet-standard:register-wallet', onRegister);

      const usable = wallets.filter((w) => w.features['aptos:connect'] && w.features['aptos:signAndSubmitTransaction']);
      const wallet = usable.find((w) => /petra/i.test(w.name)) || usable[0];
      if (!wallet) return { error: 'No Aptos wallet found. Install Petra, then reload the page.' };

      const connection = await wallet.features['aptos:connect'].connect();
      if (connection.status !== 'Approved') return { error: 'Connection was rejected in the wallet.' };
      const address = String(connection.args.address);

      const network = await wallet.features['aptos:network'].network();
      if (String(network.name).toLowerCase() !== request.network) {
        return { error: `Switch your wallet to ${request.network}, then try again.` };
      }
      if (!request.payload) return { address };
      if (address !== request.from) {
        return { error: 'Your wallet is on a different account. Disconnect and connect again.' };
      }
      const result = await wallet.features['aptos:signAndSubmitTransaction']
        .signAndSubmitTransaction({ payload: request.payload });
      if (result.status !== 'Approved') return { error: 'Transaction was rejected in the wallet.' };
      return { address, hash: result.args.hash };
    } catch (error) {
      return { error: String((error && error.message) || error) };
    }
  }

  root.Piggy = { friendlyError, parseApt, formatApt, parseDays, view, getPiggy, getWalletBalance, explorerUrl, waitForTransaction, payload, walletCall };
})(typeof window !== 'undefined' ? window : globalThis);
