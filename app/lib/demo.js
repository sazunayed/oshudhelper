// Demo data for screens the app does not fill yet. Always labelled as demo
// in the UI. Nothing here is a real patient, doctor, or pharmacy.

export const DEMO_SAVED = [
  {
    id: "demo-1",
    savedAt: "2026-12-26T08:00:00Z",
    doctor: "Dr. Mahmudur Rahman",
    hospital: "Square Hospital",
    demo: true,
    medicines: [
      { name: "Napa Extend", strength: "665mg", schedule_raw: "0+0+1", schedule: { morning: "none", noon: "none", night: "1 tablet" }, instruction_note: "After dinner", duration: "5 days", confidence: "high" },
      { name: "Azithrocin", strength: "500mg", schedule_raw: "1+0+0", schedule: { morning: "1 tablet", noon: "none", night: "none" }, instruction_note: "Before meal", duration: "3 days", confidence: "high" },
    ],
  },
  {
    id: "demo-2",
    savedAt: "2026-12-24T08:00:00Z",
    doctor: "Dr. Nusrat Jahan",
    hospital: "United Hospital",
    demo: true,
    medicines: [
      { name: "Seclo", strength: "20mg", schedule_raw: "1+0+0", schedule: { morning: "1 capsule", noon: "none", night: "none" }, instruction_note: "Before breakfast", duration: "14 days", confidence: "high" },
      { name: "Calbo-D", strength: "500mg", schedule_raw: "0+1+0", schedule: { morning: "none", noon: "1 tablet", night: "none" }, instruction_note: "After lunch", duration: null, confidence: "high" },
    ],
  },
  {
    id: "demo-3",
    savedAt: "2026-12-26T08:00:00Z",
    doctor: "Dr. Kamal Hossain",
    hospital: "United Hospital",
    demo: true,
    medicines: [
      { name: "Napa Rid", strength: "500mg", schedule_raw: "1+0+1", schedule: { morning: "1 tablet", noon: "none", night: "1 tablet" }, instruction_note: "After meal", duration: "7 days", confidence: "medium" },
      { name: "Seclo", strength: "20mg", schedule_raw: "1+0+0", schedule: { morning: "1 capsule", noon: "none", night: "none" }, instruction_note: "Before breakfast", duration: "14 days", confidence: "high" },
    ],
  },
  {
    id: "demo-4",
    savedAt: "2026-11-20T08:00:00Z",
    doctor: "Dr. Farhana Sultana",
    hospital: "United Hospital",
    demo: true,
    medicines: [
      { name: "Fexo", strength: "120mg", schedule_raw: "0+0+1", schedule: { morning: "none", noon: "none", night: "1 tablet" }, instruction_note: "At bedtime", duration: "10 days", confidence: "high" },
    ],
  },
];

export const DEMO_PHARMACIES = [
  { id: "p1", name: "Lazz Pharma", area: "Dhanmondi 27", km: "0.4", hours: "Open 24 hours", open: true, h24: true, delivery: true, x: 48, y: 30 },
  { id: "p2", name: "Tamanna Pharmacy", area: "Mirpur Road", km: "0.8", hours: "Open until 11 PM", open: true, h24: false, delivery: true, x: 70, y: 48 },
  { id: "p3", name: "Arogga Point", area: "Satmasjid Road", km: "1.2", hours: "Open 24 hours", open: true, h24: true, delivery: false, x: 36, y: 74 },
  { id: "p4", name: "Shasthya Pharmacy", area: "Kalabagan", km: "1.9", hours: "Closed at 9 PM", open: false, h24: false, delivery: false, x: 80, y: 78 },
];

export const DEMO_PATIENTS = [
  { id: "n1", name: "Rafiq Ahmed (Self)", rx: "Dr. Rahman Rx · Azithrocin 500mg", priority: "High", alert: "Alert after 30 min", notify: "Farhana Ahmed, Tanvir Ahmed", lang: "English", status: "Active" },
  { id: "n2", name: "Amina Begum (Mother)", rx: "Dr. Sultana Rx · Amlodipine 5mg", priority: "Critical", alert: "Alert after 15 min", notify: "Rafiq Ahmed", lang: "বাংলা", status: "Active" },
];

export const DEMO_ALERTS = [
  { when: "26 Dec · 8:30 PM", who: "Rafiq Ahmed", med: "Azithrocin 500mg missed", sent: "Sent to Farhana Ahmed", state: "Delivered" },
  { when: "25 Dec · 9:15 AM", who: "Amina Begum", med: "Amlodipine 5mg missed", sent: "Sent to Rafiq Ahmed", state: "Delivered" },
  { when: "24 Dec · 2:00 PM", who: "Rafiq Ahmed", med: "Napa Extend 665mg", sent: "Taken on time", state: "No alert needed" },
];

export const HELP_FAQ = [
  { q: "How does Oshudh read handwritten prescriptions?", a: "Take a clear photo in good light. Oshudh detects medicine names, strengths, and meal schedules automatically. Always check the result against the original." },
  { q: "How do I edit or pause a dose alarm?", a: "Open Dose alarms from the sidebar. Use the switch next to a dose to turn its alarm on or off." },
  { q: "How can I permanently delete my saved prescriptions?", a: "Open Saved prescriptions, then delete an item. Deleted prescriptions cannot be recovered." },
  { q: "How do I switch between English and বাংলা?", a: "Open Settings and choose a language under Language & Region. Bangla text is still being added." },
];
