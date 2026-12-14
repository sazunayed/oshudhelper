"use client";

import { useState } from "react";
import { findTestInfo, CHEAPEST_TIP, CHAIN_TIP } from "@/lib/lab-prices";

export default function LabTestRow({ name, index }) {
  const [open, setOpen] = useState(false);
  const info = findTestInfo(name);
  return (
    <div className={`med${open ? " open" : ""}`}>
      <button className="med-head" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="med-index">{String(index + 1).padStart(2, "0")}</span>
        <span>
          <span className="med-name">{info ? info.name : name}</span>
          {info && <span className="med-sub">Typical: {info.price}</span>}
        </span>
        <span className="med-right">
          <span className="chev">{open ? "▾" : "▸"}</span>
        </span>
      </button>
      <div className="med-body">
        <div className="med-body-in">
          <dl className="med-facts">
            {info ? (
              <>
                <div>
                  <dt>Typical private lab</dt>
                  <dd><strong>{info.price}</strong></dd>
                </div>
                <div>
                  <dt>Cheapest option</dt>
                  <dd>{CHEAPEST_TIP}</dd>
                </div>
                <div>
                  <dt>Good to know</dt>
                  <dd>{CHAIN_TIP}</dd>
                </div>
              </>
            ) : (
              <div>
                <dt>No price on file</dt>
                <dd>{CHEAPEST_TIP} Call the lab ahead and ask.</dd>
              </div>
            )}
          </dl>
        </div>
      </div>
    </div>
  );
}
