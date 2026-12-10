<script>
  // Nira Chain modification (2026-12-10): rewritten from chainflag/eth-faucet's page (MIT). Nira look,
  // no ENS lookup (it called an outside Ethereum service), a wallet button (fill the address, add the
  // network), and the payout's transaction linked to the explorer.
  import { onMount } from 'svelte';
  import { getAddress } from '@ethersproject/address';

  let info = $state({ account: '', network: 'testnet', payout: '1', symbol: 'NIRA', hcaptcha_sitekey: '', chain_id: '', explorer: '', rpc: '' });
  let address = $state('');
  let busy = $state(false);
  let note = $state(null); // { kind: 'ok' | 'error', text, tx? }
  let captchaReady = $state(false);
  let widget = null;
  const eth = typeof window !== 'undefined' ? window.ethereum : undefined;
  const CAPTCHA_CB = 'hcaptchaOnLoad_' + Date.now();

  const title = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
  $effect(() => { document.title = `Nira ${title(info.network)} Faucet`; });

  onMount(async () => {
    try {
      const res = await fetch('/api/info');
      if (!res.ok) throw new Error();
      info = await res.json();
    } catch {
      note = { kind: 'error', text: 'The faucet is not answering. Refresh the page in a moment.' };
    }
  });

  if (typeof window !== 'undefined') window[CAPTCHA_CB] = () => (captchaReady = true);
  $effect(() => {
    if (captchaReady && widget === null && info.hcaptcha_sitekey && window.hcaptcha) {
      widget = window.hcaptcha.render('hcaptcha', { sitekey: info.hcaptcha_sitekey });
    }
  });

  async function fromWallet() {
    note = null;
    try {
      const [a] = await eth.request({ method: 'eth_requestAccounts' });
      if (a) address = getAddress(a);
    } catch (e) {
      note = { kind: 'error', text: e?.message || 'The wallet refused.' };
    }
  }

  async function addNetwork() {
    note = null;
    const chainId = '0x' + BigInt(info.chain_id).toString(16);
    try {
      await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId }] });
      note = { kind: 'ok', text: `Your wallet is on Nira ${title(info.network)}.` };
    } catch (e) {
      if (e?.code !== 4902 && !info.rpc) {
        note = { kind: 'error', text: e?.message || 'The wallet refused.' };
        return;
      }
      try {
        await eth.request({
          method: 'wallet_addEthereumChain',
          params: [{
            chainId,
            chainName: `Nira ${title(info.network)}`,
            nativeCurrency: { name: 'Nira', symbol: info.symbol, decimals: 18 },
            rpcUrls: [info.rpc],
            ...(info.explorer ? { blockExplorerUrls: [info.explorer] } : {}),
          }],
        });
        note = { kind: 'ok', text: `Nira ${title(info.network)} added to your wallet.` };
      } catch (e2) {
        note = { kind: 'error', text: e2?.message || 'The wallet refused.' };
      }
    }
  }

  async function claim() {
    if (busy) return;
    note = null;
    let to;
    try {
      to = getAddress(address.trim());
    } catch {
      note = { kind: 'error', text: 'Not an address: 0x and 40 hex digits.' };
      return;
    }
    busy = true;
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (widget !== null) {
        const { response } = await window.hcaptcha.execute(widget, { async: true });
        headers['h-captcha-response'] = response;
      }
      const res = await fetch('/api/claim', { method: 'POST', headers, body: JSON.stringify({ address: to }) });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        note = { kind: 'ok', text: `${info.payout} ${info.symbol} sent to ${to}.`, tx: data.tx_hash };
        address = '';
      } else {
        note = { kind: 'error', text: data.msg || 'The request failed.' };
      }
    } catch (e) {
      note = { kind: 'error', text: e?.message || 'The request failed. Try again.' };
    } finally {
      busy = false;
    }
  }
</script>

<svelte:head>
  {#if info.hcaptcha_sitekey}
    <script src="https://hcaptcha.com/1/api.js?onload={CAPTCHA_CB}&render=explicit" async defer></script>
  {/if}
</svelte:head>

<main>
  <header>
    <a class="brand" href="/"><img src="/logo.svg" alt="" width="32" height="32" /><span>Nira <b>Faucet</b></span></a>
    {#if info.explorer}<a class="ghost" href={info.explorer} target="_blank" rel="noreferrer">Explorer</a>{/if}
  </header>

  <section class="card">
    <p class="tag">{title(info.network)}{info.chain_id ? ` · chain ID ${info.chain_id}` : ''}</p>
    <h1>Get {info.payout} {info.symbol}</h1>
    <p class="sub">Test coins for your Nira {info.network} wallet. One request per address, then a wait.</p>

    <form onsubmit={(e) => { e.preventDefault(); claim(); }}>
      <input bind:value={address} placeholder="Your address, 0x…" spellcheck="false" autocomplete="off" aria-label="Your address" />
      <button class="primary" disabled={busy}>{busy ? 'Sending…' : 'Send me ' + info.symbol}</button>
    </form>
    <div id="hcaptcha" data-size="invisible"></div>

    {#if eth}
      <div class="row">
        <button class="ghost" type="button" onclick={fromWallet}>Use my wallet's address</button>
        {#if info.chain_id}<button class="ghost" type="button" onclick={addNetwork}>Add Nira {info.network} to my wallet</button>{/if}
      </div>
    {/if}

    {#if note}
      <p class="note {note.kind}" role="status">
        {note.text}
        {#if note.tx}
          <br />{#if info.explorer}<a href="{info.explorer}/tx/{note.tx}" target="_blank" rel="noreferrer">View the transaction</a>{:else}<code>{note.tx}</code>{/if}
        {/if}
      </p>
    {/if}
  </section>

  <footer>
    {#if info.account}Paid from <code>{info.account}</code>. {/if}Based on <a href="https://github.com/chainflag/eth-faucet" target="_blank" rel="noreferrer">eth-faucet</a> (MIT).
  </footer>
</main>

<style>
  :global(body) {
    margin: 0;
    min-height: 100vh;
    font-family: Manrope, Inter, system-ui, -apple-system, 'Segoe UI', sans-serif;
    color: #e6edf3;
    background: radial-gradient(1200px 600px at 80% -10%, rgba(27, 236, 138, 0.12), transparent 60%),
      radial-gradient(900px 500px at -10% 110%, rgba(18, 138, 163, 0.18), transparent 60%), #0b1118;
  }
  main { max-width: 640px; margin: 0 auto; padding: 24px 20px 40px; display: flex; flex-direction: column; min-height: calc(100vh - 64px); }
  header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12vh; }
  .brand { display: flex; align-items: center; gap: 10px; color: inherit; text-decoration: none; font-size: 18px; }
  .card { background: #111923; border: 1px solid #1e2a36; border-radius: 16px; padding: 32px; box-shadow: 0 20px 60px rgba(0, 0, 0, 0.35); }
  .tag { display: inline-block; margin: 0 0 12px; padding: 3px 10px; border-radius: 999px; font-size: 12px; color: #1bec8a; background: rgba(27, 236, 138, 0.1); }
  h1 { margin: 0 0 8px; font-size: 32px; font-weight: 700; letter-spacing: -0.02em; }
  .sub { margin: 0 0 24px; color: #8c97a4; line-height: 1.5; }
  form { display: flex; gap: 10px; flex-wrap: wrap; }
  input { flex: 1 1 260px; min-width: 0; padding: 12px 14px; border-radius: 10px; border: 1px solid #263443; background: #0b1118; color: inherit; font: 14px ui-monospace, SFMono-Regular, Menlo, monospace; }
  input:focus { outline: 2px solid #128aa3; outline-offset: 1px; }
  button { padding: 12px 18px; border-radius: 10px; font: inherit; font-weight: 600; cursor: pointer; border: 1px solid transparent; }
  button:disabled { opacity: 0.6; cursor: wait; }
  .primary { background: linear-gradient(135deg, #1bec8a, #128aa3); color: #0b1118; }
  .ghost { background: transparent; color: #c4d0dc; border-color: #263443; text-decoration: none; padding: 8px 14px; border-radius: 10px; font-size: 14px; }
  .ghost:hover { border-color: #128aa3; color: #fff; }
  .row { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 14px; }
  .note { margin: 18px 0 0; padding: 12px 14px; border-radius: 10px; line-height: 1.5; word-break: break-word; }
  .note.ok { background: rgba(27, 236, 138, 0.1); color: #8ff5c3; }
  .note.error { background: rgba(240, 82, 82, 0.12); color: #ff9b9b; }
  .note a { color: inherit; font-weight: 600; }
  footer { margin-top: auto; padding-top: 32px; font-size: 12px; color: #5e6b78; text-align: center; word-break: break-all; }
  footer a { color: inherit; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
</style>
