# Nira faucet

Test coins for a Nira network: a page where anyone enters an address and gets a fixed amount,
once per address and per IP for a while. Image `ghcr.io/nnlgsakib/nira-faucet`; node-man deploys
it from a network's Chain tab.

Based on [chainflag/eth-faucet](https://github.com/chainflag/eth-faucet) v1.2.1 (MIT, see
LICENSE). Changes:

- the page: Nira's look; no ENS lookup (it called an outside service); a wallet button that fills
  the address and adds the network to the wallet; each payout links to its transaction in the explorer;
- the chain ID always comes from the node (upstream took it from the network's name, so a network
  named `sepolia` or `holesky` signed for Ethereum's chain);
- `/api/info` also gives `chain_id`, `explorer` and `rpc`; `/api/claim` gives `tx_hash`.

Flags (env in brackets): `-wallet.provider` (WEB3_PROVIDER) the node's JSON-RPC,
`-wallet.privkey` (PRIVATE_KEY) the paying key, `-faucet.amount`, `-faucet.minutes`,
`-faucet.name`, `-faucet.symbol` (NIRA), `-faucet.explorer` (EXPLORER_URL), `-faucet.rpc`
(PUBLIC_RPC) the public RPC for wallets, `-hcaptcha.sitekey`, `-hcaptcha.secret`,
`-proxycount`, `-httpport` (8080).

Build: `docker build -t nira-faucet faucet`.
