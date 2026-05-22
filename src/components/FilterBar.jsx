// Filter pills — uses the original PNG icons + Bulgarian button labels from
// the live zamunda.rip site so the desktop UI matches what users already know.
const FILTERS = [
  { key: "bgAudio",  label: "с българско аудио",        icon: "bgaudio.png" },
  { key: "bgMovies", label: "български филми",          icon: "bg.png"      },
  { key: "bgArena",  label: "българско аудио от Arena", icon: "arenabg.png" },
  { key: "zelka",    label: "видеотека от Zelka",       icon: "zelka.png"   },
];

export default function FilterBar({ filters, onToggle }) {
  return (
    <div className="filter-bar">
      {FILTERS.map((f) => {
        const on = !!filters[f.key];
        return (
          <button
            key={f.key}
            className={"filter-pill" + (on ? " active" : "")}
            onClick={() => onToggle(f.key)}
          >
            <img src={`./${f.icon}`} alt="" className="filter-pill-icon" />
            {f.label}
          </button>
        );
      })}
    </div>
  );
}
