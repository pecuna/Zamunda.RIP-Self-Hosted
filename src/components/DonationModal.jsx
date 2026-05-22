// Donation modal — crypto wallets only, addresses are click-to-copy.
import { useState, useRef, useEffect } from "react";

const WALLETS = [
  { coin: "BTC",  label: "Bitcoin",  address: "bc1qfqaedrvcmv0hk2enydp93rh38d54hcre0z3qly" },
  { coin: "ETH",  label: "Ethereum", address: "0xf38faC9eC9E10A5d091E0BF45C20A91FB12E6e9d" },
  { coin: "LTC",  label: "Litecoin", address: "ltc1qy96tlauezpr6lcc26mwrn8u4ksetjjafrnt3pw" },
  { coin: "XMR",  label: "Monero",   address: "47YjKE4D7zPpphRApGuHt1m4mDP2DXqRk2Wf9bRkmpCQz9zJ7VJWHM2Y1eYTbB4nT7sH4Pp7QgT6dGRKXrJ8mAhh9JTLVqT" },
];

function CopyButton({ value }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const onClick = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1600);
    } catch {}
  };
  return (
    <button
      className={"copy-btn" + (copied ? " is-copied" : "")}
      onClick={onClick}
      title={copied ? "Копирано!" : "Копирай"}
    >
      {copied ? "✓ Копирано" : "Копирай"}
    </button>
  );
}

export default function DonationModal({ onClose }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>
            <img src="./banana.png" alt="" className="modal-title-icon" />
            Подкрепи проекта
          </h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <div className="modal-body">
          <p>
            Zamunda.RIP е напълно безплатен. Ако искаш да помогнеш с
            хостинг и поддръжка, можеш да дариш с криптовалута:
          </p>

          <div className="wallets">
            {WALLETS.map((w) => (
              <div key={w.coin} className="wallet-row">
                <span className="wallet-coin">{w.coin}</span>
                <code className="wallet-address">{w.address}</code>
                <CopyButton value={w.address} />
              </div>
            ))}
          </div>

          <p className="muted" style={{ marginTop: 18 }}>
            Хеш на портфейлите можеш да провериш и от{" "}
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                window.electron?.openExternal("https://zamunda.rip");
              }}
            >
              zamunda.rip
            </a>
            .
          </p>
        </div>

        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose}>Затвори</button>
        </div>
      </div>
    </div>
  );
}
