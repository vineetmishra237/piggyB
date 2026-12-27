# PiggiB

A piggy bank on the [Aptos](https://aptos.dev) blockchain. Set a savings goal, lock your APT for a while if you like, and save towards it from a web app or a Chrome extension.

Live on **Aptos testnet**: [`0x8772fc5b…2b1d`](https://explorer.aptoslabs.com/account/0x8772fc5b3782b0b750e6c27a67ff79314173cb233e6b044e32c57f08a1092b1d?network=testnet)

<img src="docs/dashboard.png" alt="PiggiB dashboard showing 0.75 of a 2 APT goal" width="360">

## Features

- One piggy bank per account, with a savings goal and an optional time lock of up to 3650 days (the limit set by the apps)
- Deposit, withdraw, or break the piggy bank to get everything back
- Emergency withdrawal that works even while locked
- Progress bar, deposit count, dates, wallet balance and a link to your last transaction

## Quick start

You need [Petra](https://petra.app) (or another wallet that supports the Aptos wallet standard) set to **Testnet**, with some [testnet APT](https://aptos.dev/network/faucet).

```bash
git clone https://github.com/vineetmishra237/piggyB.git
cd piggyB
python3 -m http.server 5500 --directory client-web
```

Open http://localhost:5500 and click **Connect Wallet**. Serve the page this way rather than opening the file directly, because wallets often skip `file://` pages.

### Chrome extension

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose the `client/` folder.
3. Open any regular `https` website, then click the PiggiB icon. The extension reaches your wallet through that page.

If the popup closes while you approve a transaction, open it again to see the new balance.

## Time locks

| Action | While locked |
|---|---|
| Deposit | Allowed |
| Withdraw | Blocked |
| Break piggy bank | Blocked |
| Emergency withdraw | **Allowed** |

Emergency withdrawal is deliberate, so you can always recover your own funds. The lock is a commitment aid, not a guarantee.

## Smart contract

Module `piggy_bank`, in [`sources/gullak.move`](sources/gullak.move). Amounts are in octas (1 APT = 100,000,000 octas).

| Entry function | Arguments | Does |
|---|---|---|
| `create_piggy_bank` | `goal_amount`, `lock_duration_seconds` | Opens your piggy bank |
| `deposit` | `amount` | Moves APT into the vault |
| `withdraw` | `amount` | Takes APT out, once unlocked |
| `break_piggy_bank` | none | Returns everything and closes it, once unlocked |
| `emergency_withdraw_all` | none | Returns everything, ignoring the lock |

View functions: `piggy_bank_exists`, `get_piggy_bank_info`, `get_balance`, `get_progress_percentage`, `is_goal_reached`, `is_unlocked`, `get_time_until_unlock`, `get_vault_address`, `get_vault_balance`.

`get_piggy_bank_info` returns `(balance, goal_amount, created_at, last_deposit_at, is_locked, unlock_time, deposit_count)`.

## Development

You need the [Aptos CLI](https://aptos.dev/build/cli).

```bash
aptos move test
```

The Aptos framework is pinned to a specific commit in `Move.toml`, so that the build does not break when the framework moves ahead of your CLI.

### Deploy your own copy

```bash
scripts/deploy.sh
```

The script creates a `piggyb` testnet profile if you have none, runs the tests, publishes the contract and writes your address into both `config.js` files. Fund the account at the [faucet](https://aptos.dev/network/faucet) and run it again if publishing fails for lack of APT.

The profile's private key is stored in `.aptos/`, which git ignores. Keep it safe: you need it to upgrade the contract.

## Project layout

```
sources/       Move contract
tests/         Move unit tests
scripts/       deploy.sh
client-web/    Web app
client/        Chrome extension
docs/          Screenshot
```

`config.js`, `piggy.js` (chain and wallet calls) and `ui.js` (page logic) are identical in `client/` and `client-web/`. If you change one, copy it to the other. Only `app.js` and `popup.js` differ.

## Limitations

- A testnet project that has **not been audited**. Do not use it with real money as it stands.
- All deposits sit in one vault controlled by the contract. Whoever holds the publisher key can upgrade the contract, so users have to trust that person.
- Testnet can be reset, which removes the deployment. Run `scripts/deploy.sh` again if that happens.

## License

MIT
