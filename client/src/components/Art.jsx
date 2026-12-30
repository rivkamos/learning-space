// Original line drawings in the notebook palette: pale-blue strokes, navy accents.

const line = { fill: 'none', stroke: '#c3cdec', strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' };

/** An open book on circuit lines, beside the home greeting. */
export function HeroArt() {
  return (
    <svg className="hero-art" viewBox="0 0 420 320" {...line} aria-hidden="true">
      <path d="M0 92h60l28 28h40M0 182h112M0 262h44l30-30h44M318 140h102M318 214h36l28 28h38" />
      <g fill="#fff">
        <circle cx="38" cy="92" r="7" /><circle cx="78" cy="182" r="7" /><circle cx="26" cy="262" r="7" /><circle cx="388" cy="140" r="7" />
      </g>
      <path d="M210 92C178 72 146 68 112 74v168c34-6 66-2 98 18 32-20 64-24 98-18V74c-34-6-66-2-98 18Z" fill="#fff" />
      <path d="M210 92v168" />
      <path d="M138 108c22-2 42 2 56 10M138 136c22-2 42 2 56 10M138 164c22-2 42 2 56 10M226 118c14-8 34-12 56-10M226 146c14-8 34-12 56-10" strokeDasharray="7 8" />
      <path d="M250 182l18 18 30-36" stroke="#1e3f94" strokeWidth="5" />
      <path d="M182 40v26M210 30v28M238 40v26" stroke="#1e3f94" strokeWidth="5" />
    </svg>
  );
}

/** A pencil over ruled paper, on the sign-in screens. */
export function AuthArt() {
  return (
    <svg viewBox="0 0 420 300" {...line} aria-hidden="true">
      <rect x="70" y="40" width="220" height="230" rx="18" fill="#fff" />
      <path d="M70 92h220" />
      <path d="M100 130h160M100 166h160M100 202h110" strokeDasharray="8 9" />
      <path d="M118 40V20M178 40V20M238 40V20" stroke="#1e3f94" strokeWidth="5" />
      <g transform="rotate(-38 330 170)">
        <rect x="300" y="60" width="40" height="170" rx="6" fill="#fff" />
        <path d="M300 92h40M300 230l20 40 20-40" />
        <path d="M313 258l7 12 7-12" stroke="#1e3f94" strokeWidth="5" />
      </g>
      <path d="M0 250h50M370 70h50M370 70l-20-20" />
      <circle cx="36" cy="250" r="7" fill="#fff" />
    </svg>
  );
}

/** The site mark: an open book. */
export function BrandMark() {
  return (
    <svg viewBox="0 0 34 34" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="1.5" y="1.5" width="31" height="31" rx="8" fill="#e6ecfb" stroke="#1b2436" strokeWidth="1.5" />
      <path d="M17 11c-3-2-6-2.5-9-2v15c3-.5 6 0 9 2 3-2 6-2.5 9-2V9c-3-.5-6 0-9 2Z" fill="#fff" />
      <path d="M17 11v15" />
    </svg>
  );
}
