# Setup: making every feature work

Oshudh runs without any of the keys below, but these features stay off until
they are set:

| Feature | Needs |
|---|---|
| Saved prescriptions, settings, dose history, nurse profiles | `DATA_STORE_URL`, `DATA_STORE_TOKEN`, `SESSION_SECRET` |
| Sign in with email | the data store and `SESSION_SECRET` |
| Sign in with Google | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `APP_URL` |
| Sign in with Apple | `APPLE_*` values (Apple Developer Program, $99/year) and `APP_URL` on HTTPS |
| WhatsApp alerts | `WHATSAPP_*` values and an approved message template |
| Prescription reading | `MODEL_PROVIDER` and that provider's key (see `lib/ai.js`) |

Copy `app/.env.example` to `app/.env` (locally) or to your host's environment
settings (production). Never commit real values.

## 1. Basics

1. Generate `SESSION_SECRET`: `openssl rand -base64 48`
2. Create a Redis database at upstash.com (free tier works). Copy its REST URL
   and token into `DATA_STORE_URL` and `DATA_STORE_TOKEN`.
3. Set `APP_URL` to your public address, for example `https://oshudh.example`.
   Google and Apple need an address they can reach over HTTPS.

## 2. Google sign-in

1. Open https://console.cloud.google.com, create a project, then go to
   APIs & Services → OAuth consent screen. Choose External, fill in the app name
   and support email, and add the scopes `openid`, `email`, `profile`.
2. APIs & Services → Credentials → Create credentials → OAuth client ID.
   Type: Web application.
3. Authorized redirect URI (exactly):
   `https://your-domain.example/api/auth/oauth/google/callback`
   For local testing also add `http://localhost:3000/api/auth/oauth/google/callback`.
4. Copy the client ID and secret into `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
5. Publish the consent screen before you launch, or only test users can sign in.

## 3. Apple sign-in

1. In the Apple Developer account (developer.apple.com), create an **App ID**
   with "Sign in with Apple" enabled.
2. Create a **Services ID** (this is `APPLE_CLIENT_ID`). Enable "Sign in with
   Apple" on it and set:
   - Domain: `your-domain.example` (no https://)
   - Return URL: `https://your-domain.example/api/auth/oauth/apple/callback`
3. Create a **Key** with "Sign in with Apple" enabled. Download the `.p8` file
   once. Its ID is `APPLE_KEY_ID`. Your Team ID (top right of the account page)
   is `APPLE_TEAM_ID`.
4. `APPLE_PRIVATE_KEY` is the contents of the `.p8` file. Keep the line breaks
   as `\n` if your host stores it on one line.
5. Apple does not allow `localhost` as a return URL, so test Apple on a real
   HTTPS address.

## 4. WhatsApp alerts (Nurse Agent)

1. Create a Meta Business account and a WhatsApp Business app at
   developers.facebook.com. Add a phone number.
2. Create a **message template** in WhatsApp Manager. Category: Utility. Body
   with two variables, for example:
   `Oshudh alert: {{1}} may have missed {{2}}. Please check on them.`
   Wait for approval, then set `WHATSAPP_ALERT_TEMPLATE` to its name.
3. Set `WHATSAPP_ACCESS_TOKEN` (a permanent system-user token) and
   `WHATSAPP_PHONE_NUMBER_ID`.
4. Only relatives who agree are sent alerts. The app records that agreement
   when a relative is added. Each alert contains the patient's name and the
   medicine name, so tell relatives what they will receive.

## 5. Checking it works

- `npm run dev` from `app/`, then open http://localhost:3000.
- Sign up with email, scan a prescription, save it, and reload. It should still be there.
- Turn an alarm off and reload. It should stay off.
- Sign in with Google (once set up). Each provider's "not set up" message appears
  when its keys are missing.

## Limits to know about

- Dose reminders and nurse alerts run while the Oshudh tab is open. A closed
  browser cannot send them. Background delivery needs push notifications
  (VAPID keys) and a scheduled job, which are not built yet.
- Bangla labels are not translated yet. The language choice is saved.
- The prescription reader needs an AI provider key (see `lib/ai.js`).
