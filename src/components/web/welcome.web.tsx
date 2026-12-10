import { useAtlasAuth } from '@/auth/context';
import { Icon } from '@/components/ui/icon';
import { Globe } from '@/components/web/globe.web';
import { AtlasWordmark, WebLink } from '@/components/web/shell.web';
import { CURRENCIES } from '@/format/currencies';
import { HeroPhone, LockCard, PayoutCard, PerpsCard, PredictCard, SaveCard, SendCard, TradeCard } from '@/components/web/landing-scenes.web';
import '@/web/landing.css';

const QUESTIONS: { q: string; a: string }[] = [
  { q: 'Do I need to know crypto?', a: 'No. There is no seed phrase to keep and no gas to buy first. Sign in with Google or email and your wallet is ready.' },
  { q: 'How do I add money?', a: 'Send USDC, USDT, SOL, BTC and more from any wallet or exchange, or pay by bank transfer in Nigeria. It lands in your Atlas balance, ready to spend, trade or send.' },
  { q: 'Where can I send money?', a: 'To anyone on Atlas by their @handle, to anyone at all with an Atlas Link, to a bank in Nigeria, and to 15 more countries in their own currency.' },
  { q: 'What can I buy?', a: 'Stocks, crypto and memes across Solana, Base, Sui, NEAR and Hyperliquid, plus outcomes on Polymarket.' },
  { q: 'Where can I use Atlas?', a: 'On the web, on Android, and on iPhone from your Home Screen.' },
];

// The networks under the one balance, and what each one does in Atlas. Celo, Stellar and Arc use the
// same icons the app's Add money sheet loads.
const NETWORKS: { name: string; job: string; logo: string; light?: boolean }[] = [
  { name: 'Base', job: 'Spendable cash, sends and savings', logo: '/landing/chains/base.png' },
  { name: 'Solana', job: 'Trading cash, memes and tokenized stocks', logo: '/landing/chains/solana.png' },
  { name: 'Hyperliquid', job: 'Perps on crypto, stocks, gold and more', logo: '/landing/chains/hyperliquid.png' },
  { name: 'Polygon', job: 'Prediction markets', logo: 'https://cdn.layerswap.io/layerswap/networks/polygon_mainnet.png' },
  { name: 'Celo', job: 'Payouts abroad in local money', logo: 'https://cdn.layerswap.io/layerswap/networks/celo_mainnet.png' },
  { name: 'Stellar', job: 'Savings with Blend', logo: 'https://coin-images.coingecko.com/coins/images/100/large/Stellar_symbol_black_RGB.png', light: true },
  { name: 'Sui', job: 'Sui coins, bought from your cash', logo: '/landing/chains/sui.png' },
  { name: 'NEAR', job: 'Swaps from one chain to another', logo: '/landing/chains/near.png' },
  { name: 'Monad', job: 'Monad coins', logo: '/landing/chains/monad.png' },
  { name: 'Arc', job: 'Atlas Links, held until they are claimed', logo: 'https://assets.relay.link/icons/5042/light.png', light: true },
];

// Two rows of the app's own display currencies, sliding opposite ways.
const half = Math.ceil(CURRENCIES.length / 2);
const ROWS = [CURRENCIES.slice(0, half), CURRENCIES.slice(half)];

export function DesktopWelcome() {
  const { ready, loginWithGoogle, googleLoading, googleError } = useAtlasAuth();
  return <div className="landing">
    <nav className="l-nav" aria-label="Atlas">
      <WebLink href="/sign-in" className="l-brand" aria-label="Atlas home"><AtlasWordmark /></WebLink>
      <div className="l-links">
        <a href="#features">What it does</a>
        <a href="#networks">Networks</a>
        <a href="#currencies">Currencies</a>
        <a href="#questions">Questions</a>
      </div>
      <WebLink href="/install" className="l-btn l-btn-quiet">Get the app</WebLink>
    </nav>

    <header className="l-hero">
      <div className="l-hero-copy l-enter">
        <h1>One balance.<br />The whole world.</h1>
        <p className="l-lede">Trade, predict, save and send money anywhere, from one balance in your own currency.</p>
        <div className="l-actions">
          <button type="button" className="l-btn l-btn-pink" disabled={!ready || googleLoading} onClick={loginWithGoogle}>
            <Icon name="logo-google" size={18} color="textOnAccent" />{googleLoading ? 'Opening Google…' : 'Continue with Google'}
          </button>
          <WebLink href="/sign-in-email" className="l-btn l-btn-line"><Icon name="mail-outline" size={18} />Continue with email</WebLink>
        </div>
        {googleError ? <p className="l-error" role="alert">{googleError}</p> : null}
        <p className="l-note">No seed phrase. Your wallet is set up for you.</p>
      </div>
      <div className="l-hero-art">
        <Globe className="l-globe" />
        <HeroPhone />
        <div className="l-chip l-chip-a"><span className="l-chip-icon is-pink"><Icon name="paper-plane" size={16} color="accentPink" /></span><span><strong>€40.00 to @maya</strong><small>sent by name</small></span></div>
        <div className="l-chip l-chip-b"><span className="l-chip-icon is-blue"><Icon name="trending-up" size={16} color="tileBlue" /></span><span><strong>Bought Tesla</strong><small>$25.00</small></span></div>
      </div>
    </header>

    <section className="l-section l-features" id="features" aria-labelledby="features-title">
      <h2 id="features-title">Everything one balance can do.</h2>
      <div className="l-bento">
        <article className="l-card is-wide"><h3>Send to a name, or a link.</h3><SendCard /></article>
        <article className="l-card"><h3>Pay out in 16 countries.</h3><PayoutCard /></article>
        <article className="l-card"><h3>Stocks, crypto and memes.</h3><TradeCard /></article>
        <article className="l-card"><h3>Save, and see what it could become.</h3><SaveCard /></article>
        <article className="l-card"><h3>Call what happens next.</h3><PredictCard /></article>
        <article className="l-card is-wide is-split"><h3>Go long or short.</h3><p>Perps on crypto, stocks, gold and more, with take-profit and stop-loss set when you open.</p><PerpsCard /></article>
        <article className="l-card"><h3>Locked with your PIN.</h3><p>No seed phrase to keep, no gas to buy.</p><LockCard /></article>
      </div>
    </section>

    <section className="l-section l-chains" id="networks" aria-labelledby="networks-title">
      <div className="l-chains-head">
        <h2 id="networks-title">Ten networks. You never pick one.</h2>
        <p>Every trade, send and save runs on the network built for it. Atlas routes it there and takes the fee from the amount, so you never hold gas.</p>
      </div>
      <ul className="l-chain-grid">{NETWORKS.map((n) => (
        <li key={n.name} className="l-chain">
          <img src={n.logo} alt="" className={n.light ? 'is-light' : undefined} loading="lazy" />
          <span><strong>{n.name}</strong><small>{n.job}</small></span>
        </li>
      ))}</ul>
    </section>

    <section className="l-band" id="currencies" aria-labelledby="currencies-title">
      <div className="l-band-head">
        <h2 id="currencies-title">Your balance, in your currency.</h2>
        <p>See everything you hold in any of {CURRENCIES.length} currencies, from the dollar to the rand.</p>
      </div>
      <div className="l-rows" aria-hidden="true">
        {ROWS.map((row, r) => (
          <div key={r} className={`l-row ${r ? 'is-back' : ''}`}>
            <div className="l-track">{[...row, ...row].map((c, i) => (
              <span key={i} className="l-cur">
                <img src={`/flags/${c.country}.svg`} alt="" />
                <span><strong>{c.label}</strong><small>{c.code}</small></span>
              </span>
            ))}</div>
          </div>
        ))}
      </div>
      <ul className="l-sr">{CURRENCIES.map((c) => <li key={c.code}>{c.label}</li>)}</ul>
    </section>

    <section className="l-section l-faq" id="questions" aria-labelledby="faq-title">
      <div className="l-faq-side"><h2 id="faq-title">Questions, answered.</h2><p>The short version of how Atlas works.</p></div>
      <div className="l-qs">{QUESTIONS.map((q) => (
        <details key={q.q}><summary>{q.q}<Icon name="add" size={20} color="textSecondary" /></summary><p>{q.a}</p></details>
      ))}</div>
    </section>

    <section className="l-end" aria-labelledby="end-title">
      <div className="l-end-copy">
        <h2 id="end-title">Take the world with you.</h2>
        <p>Atlas on Android, or on your iPhone’s Home Screen.</p>
        <WebLink href="/install" className="l-btn l-btn-pink">Get the app<Icon name="arrow-forward" size={18} color="textOnAccent" /></WebLink>
      </div>
      <div className="l-end-art"><Globe className="l-end-globe" /></div>
    </section>

    <footer className="l-foot">
      <div className="l-foot-row">
        <span>One balance. The whole world.</span>
        <nav aria-label="More"><WebLink href="/install">Get the app</WebLink><WebLink href="/sign-in-email">Sign in with email</WebLink></nav>
      </div>
      <div className="l-foot-mark" aria-hidden="true">atlas<span>.</span></div>
    </footer>
  </div>;
}
