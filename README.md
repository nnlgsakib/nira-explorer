# Nira Explorer

Block explorer for [Nira Chain](https://github.com/nnlgsakib/nira-node): Blockscout with Nira's
consensus, validator and staking pages.

- `backend/`: Blockscout v10.2.6 plus a read-only proxy, `GET /api/v2/nira/*`, to the node's
  `/nira/v1` REST API (chain, consensus, committee, validators, checkpoints, rewards, supply)
- `frontend/`: Blockscout frontend v2.7.2 plus
  - home page: live epoch strip (finalized, awaiting finality, still to come), committee seats,
    randomness reveals, chain figures
  - Consensus menu: overview (epoch, committee, checkpoints, supply, rewards) and validators
  - validator list and validator pages
  - **My validator** (`/validators/me`): the operator connects their wallet and sees status and
    lifecycle, node duties, rewards; claims rewards, changes the duty address, unjails (with the
    top-up after a slash), leaves the validator set and withdraws the bond
  - **Become a validator** (`/validators/register`): paste the output of
    `nirad duty register-tx`, the page checks it against the connected wallet and sends it with
    the 100,000 NIRA bond
  - Nira wallet palette, logo and Manrope headings
- `faucet/`: test coins for anyone, image `nira-faucet` ([chainflag/eth-faucet](https://github.com/chainflag/eth-faucet)
  v1.2.1, MIT, with a Nira page and the chain ID always from the node; faucet/README.md)

## Build

```bash
scripts/build.sh                      # images nira-blockscout:dev and nira-blockscout-frontend:dev
docker build -t nira-faucet faucet    # the faucet
```

## Run

`scripts/localnet.py --explorer` in nira-node writes a Docker Compose file with both images. Settings
beyond stock Blockscout:

| Setting | Service | Value |
|---|---|---|
| `NIRA_REST_URL` | backend | node REST API, e.g. `http://node0:1317/nira/v1` |
| `NEXT_PUBLIC_VALIDATORS_CHAIN_TYPE` | frontend | `nira` |
| `NEXT_PUBLIC_COLOR_THEME_DEFAULT` | frontend | `dark` (optional) |
| `NEXT_PUBLIC_FONT_FAMILY_HEADING` | frontend | `{"name":"Manrope","url":"https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700&display=swap"}` (optional) |

Wallets: browser wallets (MetaMask, Rabby, any EIP-6963 wallet) work with no extra setting. Set
Blockscout's `NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID` to also offer WalletConnect and mobile wallets.
Every transaction is simulated first, so a revert shows its reason before the wallet opens.

Docs: [Explorer](https://github.com/nnlgsakib/nira-node/blob/main/docs-site/docs/run-a-node/explorer.md).

## Licence

GPL-3.0. Both upstream releases are the last under GPL-3.0, before Blockscout's 2026-04-22 licence.
The first commit is the unmodified upstream source
([blockscout v10.2.6](https://github.com/blockscout/blockscout/tree/v10.2.6),
[frontend v2.7.2](https://github.com/blockscout/frontend/tree/v2.7.2)); every file changed after it
carries a dated "Nira Chain modification" note. See `backend/LICENSE` and `frontend/LICENSE`.
