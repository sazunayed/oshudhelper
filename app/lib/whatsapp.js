// WhatsApp Cloud API (Meta). Used only for nurse alerts to relatives who
// have agreed to receive them. Credentials come from environment variables.

const env = (n) => process.env[n] || "";

export function whatsappConfigured() {
  return !!(env("WHATSAPP_ACCESS_TOKEN") && env("WHATSAPP_PHONE_NUMBER_ID"));
}

// Bangladeshi numbers to international form: 01XXXXXXXXX -> 8801XXXXXXXXX
export function normalizePhone(p) {
  let d = String(p || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("01")) d = "880" + d.slice(1);
  return d;
}

export async function sendNurseAlert({ to, patientName, medicine }) {
  const digits = normalizePhone(to);
  const template = env("WHATSAPP_ALERT_TEMPLATE");
  // Business-initiated messages need an approved template outside the 24-hour window.
  const body = template
    ? {
        messaging_product: "whatsapp",
        to: digits,
        type: "template",
        template: {
          name: template,
          language: { code: env("WHATSAPP_TEMPLATE_LANG") || "en" },
          components: [
            {
              type: "body",
              parameters: [
                { type: "text", text: patientName },
                { type: "text", text: medicine },
              ],
            },
          ],
        },
      }
    : {
        messaging_product: "whatsapp",
        to: digits,
        type: "text",
        text: { body: `Oshudh alert: ${patientName} may have missed ${medicine}. Please check on them.` },
      };
  const res = await fetch(
    `https://graph.facebook.com/${env("WHATSAPP_API_VERSION") || "v21.0"}/${env("WHATSAPP_PHONE_NUMBER_ID")}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env("WHATSAPP_ACCESS_TOKEN")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    }
  );
  return res.ok;
}
