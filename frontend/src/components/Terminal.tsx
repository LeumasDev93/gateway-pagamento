/** Ilustração da entrada: um terminal de pagamento com cartão e talão. */
export function Terminal({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 640 900" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="t-corpo" x1="0" x2="1"><stop offset="0" stopColor="#24343f" /><stop offset="1" stopColor="#14212b" /></linearGradient>
        <linearGradient id="t-ecra" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e9f6f4" /><stop offset="1" stopColor="#bfe3df" /></linearGradient>
        <linearGradient id="t-cartao" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffcf4a" /><stop offset="1" stopColor="#f3a712" /></linearGradient>
      </defs>
      <rect width="640" height="900" fill="#0b5c73" />
      <circle cx="560" cy="180" r="330" fill="#0f6c86" />
      <circle cx="560" cy="180" r="205" fill="#167d99" />
      <path d="M0 690 C150 640 300 730 640 640 V900 H0Z" fill="#084557" />

      <g transform="rotate(-9 320 520)">
        <path d="M212 330 L640 760 V1160 H330 L160 990Z" fill="#06303d" opacity=".55" />

        <path d="M206 330 V92 l17 12 17-12 17 12 17-12 17 12 17-12 17 12 17-12 17 12 17-12 17 12 17-12 17 12 17-12V330Z" fill="#fff" />
        <path d="M410 104 l17-12 17 12 17-12V330H410Z" fill="#dfe8ea" />
        <g fill="#14212b" fontFamily="'Archivo Variable',Arial,sans-serif">
          <text x="230" y="150" fontSize="19" fontWeight="700">Compra</text>
          <text x="230" y="183" fontSize="15">Cartão •••• 4242</text>
          <text x="230" y="209" fontSize="15">Autorizado</text>
          <text x="230" y="258" fontSize="29" fontWeight="800">1 500 CVE</text>
        </g>
        <path d="M230 274 H400" stroke="#14212b" strokeWidth="2" strokeDasharray="5 5" />

        <rect x="160" y="300" width="320" height="720" rx="44" fill="url(#t-corpo)" />
        <path d="M204 300 H436 A44 44 0 0 1 480 344 V352 A44 44 0 0 0 436 308 H204 A44 44 0 0 0 160 352 V344 A44 44 0 0 1 204 300Z" fill="#4b606d" />
        <rect x="192" y="318" width="280" height="12" rx="6" fill="#070d12" />
        <rect x="190" y="352" width="260" height="170" rx="16" fill="#070d12" />
        <rect x="200" y="362" width="240" height="150" rx="9" fill="url(#t-ecra)" />
        <circle cx="320" cy="418" r="31" fill="#0b5c73" />
        <path d="M305 419 l11 11 20-23" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        <text x="320" y="484" textAnchor="middle" fontSize="21" fontWeight="700" fill="#14212b" fontFamily="'Archivo Variable',Arial,sans-serif">Pagamento aceite</text>

        {[0, 1, 2, 3].map((r) => [0, 1, 2].map((c) => (
          <g key={`${r}${c}`} transform={`translate(${196 + c * 86} ${548 + r * 62})`}>
            <rect y="4" width="76" height="48" rx="11" fill="#070d12" />
            <rect width="76" height="48" rx="11" fill="#3b4f5c" />
            <text x="38" y="32" textAnchor="middle" fontSize="22" fontWeight="600" fill="#fff" fontFamily="'Archivo Variable',Arial,sans-serif">{["123", "456", "789", "*0#"][r][c]}</text>
          </g>
        )))}
        {["#d64533", "#ffc02e", "#2f9e62"].map((f, c) => (
          <g key={f} transform={`translate(${196 + c * 86} 800)`}><rect y="4" width="76" height="48" rx="11" fill="#070d12" /><rect width="76" height="48" rx="11" fill={f} /></g>
        ))}
      </g>

      <g transform="translate(398 560) rotate(14)">
        <rect x="-12" y="20" width="300" height="188" rx="18" fill="#06303d" opacity=".5" />
        <rect width="300" height="188" rx="18" fill="url(#t-cartao)" />
        <path d="M150 188 C190 110 240 70 300 58 V170 A18 18 0 0 1 282 188Z" fill="#e58e08" opacity=".55" />
        <rect x="26" y="56" width="50" height="38" rx="7" fill="#fff3cf" />
        <path d="M26 75 H76 M43 56 V94 M59 56 V94" stroke="#c98c10" strokeWidth="2" />
        <path d="M92 62 q9 13 0 26 M103 56 q14 19 0 38 M114 50 q19 25 0 50" fill="none" stroke="#14212b" strokeWidth="4" strokeLinecap="round" />
        <text x="26" y="140" fontSize="21" fontWeight="600" fill="#14212b" fontFamily="'Archivo Variable',Arial,sans-serif">•••• •••• •••• 4242</text>
      </g>
    </svg>
  );
}
