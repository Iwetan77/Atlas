import { useEffect, useState } from 'react';

import { Icon } from '@/components/ui/icon';

// Live pieces of the app for the landing page: drawn in the app's own look and moving through what
// it does, instead of still screenshots. Everything loops; with reduced motion each rests on its
// finished state.

function useStill() {
  const [still, setStill] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setStill(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return still;
}

// The hero phone: the balance, a buy, a send, round and round.
const SCENES = ['home', 'buy', 'send'] as const;
export function HeroPhone() {
  const still = useStill();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (still) return;
    const t = setInterval(() => setI((n) => (n + 1) % SCENES.length), 4200);
    return () => clearInterval(t);
  }, [still]);
  const scene = SCENES[i];
  return <div className="l-phone l-hero-phone l-enter is-late" role="img" aria-label="The Atlas app showing a balance, buying Tesla and sending money to a friend">
    <div className="ls-screen">
      <div className="ls-status"><span>9:41</span><span className="ls-status-icons"><i /><i /><i /></span></div>
      <div key={scene} className={`ls-scene is-${scene}`}>
        {scene === 'home' ? <HomeScene /> : scene === 'buy' ? <BuyScene /> : <SendScene />}
      </div>
      <div className="ls-tabs" aria-hidden="true">
        {(['home', 'trending-up', 'pulse', 'planet', 'grid'] as const).map((n, k) => (
          <span key={n} className={(scene === 'home' && k === 0) || (scene === 'buy' && k === 1) ? 'is-on' : ''}><Icon name={n} size={15} color={(scene === 'home' && k === 0) || (scene === 'buy' && k === 1) ? 'accentPink' : 'textSecondary'} /></span>
        ))}
      </div>
    </div>
  </div>;
}

function HomeScene() {
  return <>
    <div className="ls-balance">
      <span className="ls-label">Balance</span>
      <strong className="ls-amount ls-count">$2,418.06</strong>
      <div className="ls-actions"><span className="ls-pill is-pink"><Icon name="arrow-down" size={12} color="textOnAccent" />Add</span><span className="ls-pill"><Icon name="paper-plane" size={12} />Send</span></div>
    </div>
    <div className="ls-cash">
      <div><span className="ls-label">Spendable</span><strong>$1,180.20</strong></div>
      <div><span className="ls-label">Trading</span><strong>$1,237.86</strong></div>
    </div>
    <span className="ls-label ls-head">Your assets</span>
    {[['Tesla', '+4.2%', 'up'], ['Solana', '+1.8%', 'up'], ['BONK', '−3.1%', 'down']].map(([n, p, d], k) => (
      <div key={n} className="ls-row ls-rise" style={{ animationDelay: `${300 + k * 140}ms` }}>
        <Logo name={n} /><strong>{n}</strong><span className={`ls-change is-${d}`}>{p}</span>
      </div>
    ))}
  </>;
}

// The app's own asset logos.
const LOGO: Record<string, string> = {
  Tesla: '/landing/assets/tsla.png', Solana: '/landing/assets/sol.png', Nvidia: '/landing/assets/nvda.png', BONK: '/landing/assets/bonk.png',
};
const Logo = ({ name }: { name: string }) => <img className="ls-logo" src={LOGO[name]} alt="" />;

function BuyScene() {
  return <>
    <div className="ls-top"><span className="ls-back"><Icon name="chevron-back" size={12} color="accentPink" /></span><Logo name="Tesla" /><strong>Tesla</strong></div>
    <strong className="ls-amount">$431.52</strong>
    <span className="ls-change is-up">+4.2% today</span>
    <svg viewBox="0 0 200 70" className="ls-chart" aria-hidden="true"><path d="M0 58 L18 52 L34 55 L52 44 L70 47 L88 36 L106 39 L124 28 L142 31 L160 18 L178 22 L200 8" /></svg>
    <div className="ls-sheet ls-rise" style={{ animationDelay: '900ms' }}>
      <div className="ls-line"><span>You pay</span><strong>$25.00</strong></div>
      <div className="ls-line"><span>From</span><strong>Trading</strong></div>
      <span className="ls-cta ls-press">Buy Tesla</span>
    </div>
    <div className="ls-done"><span className="ls-check"><Icon name="checkmark" size={18} color="textOnAccent" /></span>Bought Tesla</div>
  </>;
}

function SendScene() {
  return <>
    <div className="ls-top"><span className="ls-back"><Icon name="chevron-back" size={12} color="accentPink" /></span><strong>Send</strong></div>
    <div className="ls-to"><span className="ls-mark is-pink">M</span><span><strong>@maya</strong><small>on Atlas</small></span></div>
    <strong className="ls-amount ls-type">$40.00</strong>
    <div className="ls-keys" aria-hidden="true">{['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'].map((k) => <span key={k} className={k === '4' || k === '0' ? 'is-hit' : ''}>{k}</span>)}</div>
    <span className="ls-cta ls-press">Send $40.00</span>
    <div className="ls-done"><span className="ls-check"><Icon name="checkmark" size={18} color="textOnAccent" /></span>Sent to @maya</div>
  </>;
}

// The grid's cards.
export function SendCard() {
  return <div className="lc-send">
    <div className="lc-panel">
      <span className="ls-label">To</span>
      <div className="ls-to"><span className="ls-mark is-pink">M</span><span><strong>@maya</strong><small>on Atlas</small></span></div>
      <strong className="lc-big ls-type">€40.00</strong>
      <span className="lc-status"><span className="lc-dot" />Sent</span>
    </div>
    <div className="lc-panel lc-link">
      <span className="ls-label">Or share an Atlas Link</span>
      <div className="lc-url"><span>justatlas.xyz/invite/7Kq2Xb</span><span className="ls-pill is-pink">Copy</span></div>
      <small>They claim it to their bank or their own Atlas, no account needed.</small>
    </div>
  </div>;
}

const PAYOUTS: [string, string, string][] = [
  ['NG', 'Nigeria', 'Naira to any bank'], ['KE', 'Kenya', 'Kenyan shillings'], ['GH', 'Ghana', 'Ghanaian cedis'],
  ['ZA', 'South Africa', 'Rand'], ['PH', 'Philippines', 'Philippine pesos'], ['BR', 'Brazil', 'Brazilian reais'],
  ['CA', 'Canada', 'Canadian dollars'], ['AU', 'Australia', 'Australian dollars'], ['SN', 'Senegal', 'CFA francs'],
  ['CI', "Côte d'Ivoire", 'CFA francs'],
];
export function PayoutCard() {
  return <div className="lc-list" aria-hidden="true">
    <div className="lc-scroll">{[...PAYOUTS, ...PAYOUTS].map(([c, n, l], k) => (
      <div key={k} className="lc-country"><img src={`/flags/${c}.svg`} alt="" /><span><strong>{n}</strong><small>{l}</small></span><Icon name="chevron-forward" size={14} color="textSecondary" /></div>
    ))}</div>
  </div>;
}

export function TradeCard() {
  const rows: [string, string, string, string, string][] = [
    ['Tesla', 'Stock', '+4.2%', 'up', 'M0 26 L15 22 L30 24 L45 15 L60 17 L75 8 L90 4'],
    ['Solana', 'Crypto', '+1.8%', 'up', 'M0 20 L15 24 L30 14 L45 18 L60 10 L75 12 L90 6'],
    ['Nvidia', 'Stock', '+0.9%', 'up', 'M0 22 L15 18 L30 20 L45 16 L60 14 L75 15 L90 10'],
    ['BONK', 'Meme', '−3.1%', 'down', 'M0 8 L15 12 L30 9 L45 18 L60 15 L75 22 L90 24'],
  ];
  return <div className="lc-trade" aria-hidden="true">{rows.map(([n, k, p, d, path], i) => (
    <div key={n} className="lc-asset">
      <Logo name={n} />
      <span className="lc-name"><strong>{n}</strong><small>{k}</small></span>
      <svg viewBox="0 0 90 30" className={`lc-spark is-${d}`} style={{ animationDelay: `${i * 220}ms` }}><path d={path} pathLength={1} /></svg>
      <span className={`ls-change is-${d}`}>{p}</span>
    </div>
  ))}</div>;
}

// Savings as the app shows them: the jar. What you put in is the pink layer, interest fills green on
// top, and the slider runs from a month to five years. Worked out at an example 7% a year, compounded
// monthly, on $1,000.
const JAR: { label: string; p: number; total: string; interest: string; fill: number }[] = [
  { label: '1 month', p: 0, total: '$1,005.83', interest: '+$5.83', fill: 0.014 },
  { label: '1 year', p: 0.2, total: '$1,072.29', interest: '+$72.29', fill: 0.17 },
  { label: '3 years', p: 0.6, total: '$1,232.93', interest: '+$232.93', fill: 0.56 },
  { label: '5 years', p: 1, total: '$1,417.63', interest: '+$417.63', fill: 1 },
];
export function SaveCard() {
  const still = useStill();
  const [i, setI] = useState(still ? 3 : 0);
  useEffect(() => {
    if (still) return;
    const t = setInterval(() => setI((n) => (n + 1) % JAR.length), 1500);
    return () => clearInterval(t);
  }, [still]);
  const j = JAR[still ? 3 : i];
  return <div className="lc-jar-card" aria-hidden="true">
    <span className="ls-label">If you saved $1,000.00 for</span>
    <strong className="lc-period">{j.label}</strong>
    <div className="lc-jar-row">
      <div className="lc-jar"><span className="lc-jar-lid" /><span className="lc-jar-body"><span className="lc-jar-yours" /><span className="lc-jar-gain" style={{ transform: `scaleY(${j.fill})` }} /></span></div>
      <div className="lc-jar-sums">
        <strong>{j.total}</strong>
        <span className="is-gain"><i />{j.interest} interest</span>
        <span className="is-yours"><i />$1,000.00 yours</span>
      </div>
    </div>
    <div className="lc-slider"><span className="lc-slider-fill" style={{ transform: `scaleX(${j.p})` }} /><span className="lc-slider-thumb" style={{ transform: `translateX(${j.p * 100}%)` }}><i /></span></div>
    <div className="lc-slider-ends"><span>1 month</span><span>5 years</span></div>
    <small>Returns aren’t fixed. This updates as rates change.</small>
  </div>;
}

export function PredictCard() {
  return <div className="lc-predict" aria-hidden="true">
    <strong className="lc-q">Who wins the league?</strong>
    {[['Home side', 'is-a'], ['Away side', 'is-b'], ['Draw', 'is-c']].map(([n, c]) => (
      <div key={n} className="lc-odd"><span>{n}</span><span className="lc-track"><span className={`lc-fill ${c}`} /></span></div>
    ))}
    <div className="lc-buy"><span className="ls-pill is-pink">Yes</span><span className="ls-pill">No</span></div>
  </div>;
}

export function PerpsCard() {
  return <div className="lc-perps" aria-hidden="true">
    <div className="lc-side"><span className="lc-slide" /><span>Long</span><span>Short</span></div>
    <div className="ls-line"><span>BTC</span><strong className="lc-lev">5×</strong></div>
    <div className="ls-line"><span>Take profit</span><strong className="is-up">+20%</strong></div>
    <div className="ls-line"><span>Stop loss</span><strong className="is-down">−10%</strong></div>
  </div>;
}

export function LockCard() {
  return <div className="lc-lock" aria-hidden="true">
    <div className="lc-pins">{[0, 1, 2, 3].map((i) => <span key={i} style={{ animationDelay: `${300 + i * 260}ms` }} />)}</div>
    <span className="lc-face"><Icon name="scan-outline" size={14} color="accentPink" />Or use Face ID</span>
  </div>;
}
