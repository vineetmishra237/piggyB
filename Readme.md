# PiggyB: Advanced Aptos Piggy Bank

PiggyB is a decentralized savings dApp built on the Aptos blockchain. It allows users to create personal piggy banks, set savings goals, time-lock their funds, and manage deposits and withdrawals securely using Move smart contracts.

## Features

- **Create a Piggy Bank:** Set a savings goal and optional lock duration for your funds.
- **Deposit & Withdraw:** Add or withdraw Aptos coins (APT) from your piggy bank, with lock enforcement.
- **Break Piggy Bank:** Withdraw all funds and close your piggy bank at any time (if unlocked).
- **Emergency Withdraw:** Instantly withdraw all funds in emergencies.
- **Progress Tracking:** View your balance, goal, progress, and lock status in a modern dashboard.
- **Web & Extension Frontends:** Use PiggyB as a Chrome extension or standalone web app.

## Smart Contract

- Written in Move (`sources/gullak.move`), tested in `tests/`
- The deposit vault is created automatically when the module is published
- Time locks block `withdraw` and `break_piggy_bank`. `emergency_withdraw_all` deliberately ignores them
- Deployed on testnet at [`0x8772fc5b3782b0b750e6c27a67ff79314173cb233e6b044e32c57f08a1092b1d`](https://explorer.aptoslabs.com/account/0x8772fc5b3782b0b750e6c27a67ff79314173cb233e6b044e32c57f08a1092b1d?network=testnet)

## Deploy

Needs the [Aptos CLI](https://aptos.dev/build/cli).

```bash
scripts/deploy.sh
```

The script creates a `piggyb` testnet profile if you have none, runs the tests, publishes, and writes the new address into `client/config.js` and `client-web/config.js`. The account needs testnet APT from https://aptos.dev/network/faucet.

## Run the Web App

```bash
python3 -m http.server 5500 --directory client-web
```

Open http://localhost:5500 in a browser with [Petra](https://petra.app) set to **Testnet**. Opening `index.html` straight from disk may not work, because wallets often skip `file://` pages.

## Use the Chrome Extension

1. Open `chrome://extensions`, turn on Developer mode, and load `client/` as an unpacked extension.
2. Open any regular `https` page, then click the extension. It reaches your wallet through that page.
3. If the popup closes while you approve a transaction, reopen it to see the updated balance.

## Development

```bash
aptos move test
```

`config.js`, `piggy.js` and `ui.js` are identical in `client/` and `client-web/`. Edit one and copy it to the other. Only `app.js` and `popup.js` differ.

## Interacting with the Contract

- Use the Chrome extension (`client/`) or web app (`client-web/`) to interact with your PiggiB.
- Supported actions:
  - Create your PiggiB (one per user)
  - Deposit APT
  - Withdraw APT (if unlocked)
  - Break PiggiB (withdraw all and close)
  - Emergency withdraw all
  - View your goal, balance, and progress

## Example Workflow

Below is an example workflow for using the PiggiB Move contract. Replace `<deployed_address>` with your actual contract address and provide the required arguments as needed.

1. **Create Your PiggiB (Piggy Bank)** (run once per user):
   ```bash
   aptos move run --function-id '<deployed_address>::piggy_bank::create_piggy_bank' --args <goal_amount_in_octas> <lock_duration_seconds>
   ```
   - `<goal_amount_in_octas>`: Your savings goal in Octas (1 APT = 100,000,000 Octas)
   - `<lock_duration_seconds>`: Lock duration in seconds (0 for no lock)

2. **Deposit Funds:**
   ```bash
   aptos move run --function-id '<deployed_address>::piggy_bank::deposit' --args <amount_in_octas>
   ```
   - `<amount_in_octas>`: Amount to deposit in Octas

3. **Withdraw Funds:**
   ```bash
   aptos move run --function-id '<deployed_address>::piggy_bank::withdraw' --args <amount_in_octas>
   ```
   - `<amount_in_octas>`: Amount to withdraw in Octas (must be unlocked and have sufficient balance)

4. **Break PiggiB (Withdraw All & Close):**
   ```bash
   aptos move run --function-id '<deployed_address>::piggy_bank::break_piggy_bank'
   ```

5. **Emergency Withdraw All:**
   ```bash
   aptos move run --function-id '<deployed_address>::piggy_bank::emergency_withdraw_all'
   ```

6. **View PiggiB Info:**
   ```bash
   aptos move view --function-id '<deployed_address>::piggy_bank::get_piggy_bank_info' --args <user_address>
   ```
   - Returns: (balance, goal_amount, created_at, last_deposit_at, is_locked, unlock_time, deposit_count)

7. **Check if PiggiB Exists:**
   ```bash
   aptos move view --function-id '<deployed_address>::piggy_bank::piggy_bank_exists' --args <user_address>
   ```
   - Returns: true/false

## License

MIT
