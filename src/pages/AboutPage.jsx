export default function AboutPage() {
  const openExt = (url) => (e) => {
    e.preventDefault();
    window.electron?.openExternal(url);
  };

  return (
    <div className="page">
      <h1>🍌 Zamunda.RIP — Desktop</h1>
      <p>
        Офлайн архив на торентите от <b>Zamunda.NET</b>, <b>ArenaBG</b> и{" "}
        <b>Zelka.org</b>. Цялата база данни идва вградена в инсталатора — работи
        дори ако <code>zamunda.rip</code> изчезне завинаги.
      </p>

      <h2>Източници</h2>
      <ul>
        <li>
          Официална страница:{" "}
          <a href="#" onClick={openExt("https://zamunda.rip")}>zamunda.rip</a>
        </li>
        <li>
          GitHub:{" "}
          <a href="#" onClick={openExt("https://github.com/codeobfuscation/Zamunda.RIP-Self-Hosted")}>
            codeobfuscation/Zamunda.RIP-Self-Hosted
          </a>
        </li>
        <li>
          Discord:{" "}
          <a href="#" onClick={openExt("https://discord.gg/bayflix")}>
            discord.gg/bayflix
          </a>
        </li>
      </ul>

      <h2>Свързани проекти</h2>
      <ul>
        <li>
          <a href="#" onClick={openExt("https://bayflix.to")}>Bayflix.TO</a>
        </li>
        <li>
          <a href="#" onClick={openExt("https://bayflix.mov")}>Bayflix.MOV</a>
        </li>
        <li>
          <a href="#" onClick={openExt("https://bayflix.sb")}>Bayflix.SB</a>
        </li>
        <li>
          <a href="#" onClick={openExt("https://mrusentop.shop")}>МръсенТоп.SHOP</a>
        </li>
      </ul>

      <p className="muted">
        Лиценз: GPL-3.0. Това приложение разпространява само метаданни и магнитни линкове —
        не съхранява и не разпространява авторско съдържание.
      </p>
    </div>
  );
}
