import { HOSPITALS, MORE_HOSPITALS_URL } from "@/lib/lab-prices";

// Official websites open in a new browser tab.
export default function HospitalLinks() {
  return (
    <div className="hosp">
      <p className="am-group">Where to get tests done</p>
      <ul className="pf-list">
        {HOSPITALS.map((h) => (
          <li className="pf-item" key={h.url}>
            <div className="pf-info">
              <strong>{h.name}</strong>
            </div>
            <div className="pf-actions">
              <a className="am-link" href={h.url} target="_blank" rel="noopener noreferrer">
                Visit website
              </a>
            </div>
          </li>
        ))}
      </ul>
      <a
        className="btn ghost wide"
        href={MORE_HOSPITALS_URL}
        target="_blank"
        rel="noopener noreferrer"
      >
        More hospitals
      </a>
    </div>
  );
}
