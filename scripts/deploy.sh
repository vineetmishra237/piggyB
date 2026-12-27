#!/usr/bin/env bash
# Publishes the contract and points both clients at it.
# Usage: scripts/deploy.sh   (testnet; creates the "piggyb" CLI profile if missing)
set -euo pipefail
cd "$(dirname "$0")/.."
PROFILE="${PROFILE:-piggyb}"

if ! aptos config show-profiles --profile "$PROFILE" 2>/dev/null | grep -q '"account"'; then
  echo "Creating profile '$PROFILE'. Its private key is stored in .aptos/ (git-ignored)."
  aptos init --profile "$PROFILE" --network testnet
fi

ADDRESS="0x$(aptos config show-profiles --profile "$PROFILE" | sed -n 's/.*"account": "\(0x\)\{0,1\}\([0-9a-f]*\)".*/\2/p')"
[ "$ADDRESS" != "0x" ] || { echo "Could not read the address of profile '$PROFILE'."; exit 1; }

echo "Publishing from $ADDRESS. If it has no testnet APT, fund it at"
echo "https://aptos.dev/network/faucet and run this script again."
# Testnet rejects bytecode older than version 8, which older CLIs emit by default.
VERSIONS=(--bytecode-version 8 --language-version 2.2)
aptos move test "${VERSIONS[@]}"
aptos move publish --profile "$PROFILE" --named-addresses "gullak=$PROFILE" "${VERSIONS[@]}"

for file in client/config.js client-web/config.js; do
  sed -i.bak "s/moduleAddress: \"[^\"]*\"/moduleAddress: \"$ADDRESS\"/" "$file" && rm "$file.bak"
done
echo "Done. Clients now point at $ADDRESS. Commit the two config.js files."
