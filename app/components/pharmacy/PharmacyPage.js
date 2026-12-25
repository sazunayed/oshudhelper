"use client";

import PharmacyFinder from "@/components/pharmacy/PharmacyFinder";

// Live pharmacy search: uses your location or a phone number.
export default function PharmacyPage() {
  return (
    <section className="ph">
      <p className="ph-kicker">Pharmacy finder — Bangladesh</p>
      <h1>Nearby pharmacies</h1>
      <p className="ph-sub">Find pharmacies near you, or look up a pharmacy by its phone number.</p>
      <div className="ph-finder">
        <PharmacyFinder medicines={[]} />
      </div>
    </section>
  );
}
