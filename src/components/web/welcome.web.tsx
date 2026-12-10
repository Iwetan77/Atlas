import { useAtlasAuth } from '@/auth/context';
import { Icon } from '@/components/ui/icon';
import { Globe } from '@/components/web/globe.web';
import { AtlasWordmark, WebLink } from '@/components/web/shell.web';
import { CURRENCIES } from '@/format/currencies';
import '@/web/landing.css';

const QUESTIONS: { q: string; a: string }[] = [
  { q: 'Do I need to know crypto?', a: 'No. There is no seed phrase to keep and no gas to buy first. Sign in with Google or email and your wallet is ready.' },
  { q: 'How does naira get in?', a: 'Choose Add money and pay by bank transfer. It lands in your Atlas balance, ready to spend, trade or send.' },
  { q: 'Can I cash out to my bank?', a: 'Yes. Sell to naira and it is paid to your Nigerian bank account.' },
  { q: 'What can I buy?', a: 'Stocks, crypto and memes across Solana, Base, Sui, NEAR and Hyperliquid, plus outcomes on Polymarket.' },
  { q: 'Where can I use Atlas?', a: 'On the web, on Android, and on iPhone from your Home Screen.' },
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
        <a href="#predict">Predictions</a>
        <a href="#currencies">Currencies</a>
        <a href="#questions">Questions</a>
      </div>
      <WebLink href="/install" className="l-btn l-btn-quiet">Get the app</WebLink>
    </nav>

    <header className="l-hero">
      <div className="l-hero-copy l-enter">
        <h1>One balance.<br />The whole world.</h1>
        <p className="l-lede">Add naira from your bank. Trade, predict, save and send it anywhere.</p>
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
        <div className="l-phone l-hero-phone l-enter is-late"><img src="/landing/savings.png" alt="Atlas savings, showing a balance and what it could grow to" /></div>
        <div className="l-chip l-chip-a"><span className="l-chip-icon is-pink"><Icon name="arrow-down" size={16} color="accentPink" /></span><span><strong>₦20,000 added</strong><small>from your bank</small></span></div>
        <div className="l-chip l-chip-b"><span className="l-chip-icon is-blue"><Icon name="trending-up" size={16} color="tileBlue" /></span><span><strong>Bought Tesla</strong><small>$25.00</small></span></div>
      </div>
    </header>

    <section className="l-split" id="predict" aria-labelledby="predict-title">
      <div className="l-split-copy">
        <h2 id="predict-title">Call what happens next.</h2>
        <p>Back an outcome on Polymarket from the same balance. Football, crypto, politics, culture.</p>
        <ul className="l-ticks">
          <li><Icon name="checkmark" size={18} color="accentPink" />See the odds before you pick</li>
          <li><Icon name="checkmark" size={18} color="accentPink" />Sell your shares before it ends</li>
          <li><Icon name="checkmark" size={18} color="accentPink" />Winnings land back in your balance</li>
        </ul>
      </div>
      <div className="l-split-art">
        <div className="l-phone"><img src="/landing/predictions.png" alt="Atlas Predictions, showing Bitcoin price markets and their odds" loading="lazy" /></div>
      </div>
    </section>

    <section className="l-band" id="currencies" aria-labelledby="currencies-title">
      <div className="l-band-head">
        <h2 id="currencies-title">Your balance, in your currency.</h2>
        <p>See everything you hold in any of {CURRENCIES.length} currencies, from naira to the euro.</p>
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

    <section className="l-section l-safe" aria-labelledby="safe-title">
      <h2 id="safe-title">Simple on top. Careful underneath.</h2>
      <dl className="l-facts">
        <div><dt>No seed phrase</dt><dd>Your wallet is made for you when you sign in. Nothing to write down or lose.</dd></div>
        <div><dt>No gas to buy</dt><dd>Network fees come out of the move itself, so you never top up a coin just to pay them.</dd></div>
        <div><dt>Locked with your PIN</dt><dd>Step away and Atlas asks for your PIN, or your face, before it opens again.</dd></div>
      </dl>
    </section>

    <section className="l-section l-faq" id="questions" aria-labelledby="faq-title">
      <h2 id="faq-title">Questions, answered.</h2>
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
