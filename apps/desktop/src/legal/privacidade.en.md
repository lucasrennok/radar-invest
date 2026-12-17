# Privacy Policy

_Last updated: December 16, 2026_

Radar Invest is open-source **investment analysis** software. Each installation (server) is run by a person or company, the **operator**, who is the controller of your data under Brazil's General Data Protection Law (Law 13,709/2018, LGPD).

**Contact for the operator of this installation:** {{contato}}

## 1. What we collect

- **Account:** name, email and password. The password is never stored: only an irreversible hash (Argon2id).
- **What you add:** watchlist, personal notes (stored **encrypted**), portfolio (assets, quantities and prices), alerts, notifications and preferences.
- **Devices:** to send phone notifications we store the push token (encrypted) and the device name.
- **Technical records:** security events (sign-in, password change, export, deletion) with a date and a code derived from the IP address that cannot be turned back into the IP. Server logs never contain passwords or tokens.

We do not collect ID documents, bank details, location, contacts or browsing data for advertising.

## 2. Why we use it

| Purpose                                                                                 | Legal basis (LGPD, art. 7)         |
| --------------------------------------------------------------------------------------- | ---------------------------------- |
| Create and keep your account and provide the service (portfolio, alerts, notifications) | Performance of a contract (item V) |
| Security: prevent unauthorized access, brute force and fraud                            | Legitimate interest (item IX)      |
| Comply with legal obligations, when applicable                                          | Legal obligation (item II)         |

We **do not** sell data, show ads, build investor profiles or use your data to recommend investments.

## 3. Who we share it with

Only what the service needs to work:

- **Server hosting** chosen by the operator, where the database lives.
- **Expo (phone push):** receives the device token and the notification text.
- **Market data (brapi.dev, Central Bank of Brazil) and news (RSS) providers:** receive only the **ticker** being looked up, never your personal data.

## 4. Security

Always HTTPS, Argon2id passwords, notes and tokens encrypted with AES-256-GCM, sessions that expire and are revoked when you change your password, lockout after failed attempts and automated security tests. In the desktop app, the session is encrypted by the operating system; in the web version, it stays in the browser's local storage until you sign out or use "Data in this browser → Reset the app".

## 5. How long we keep it

- Account data: while the account exists.
- Read notifications: 90 days (unread: 180 days).
- Expired or closed sessions: deleted after 7 days.
- Security records: 1 year.
- Backups: up to 14 days after deletion.

## 6. Your rights (LGPD, art. 18)

At any time, right in the app under **Settings**, you can:

- **Access and take your data:** "Export my data" creates a file with everything.
- **Correct it:** change preferences and password.
- **Delete your data** while keeping the account, or **delete the account** with all its data.

For other requests (information about sharing, reviews, complaints), contact the operator using the address above. You may also contact Brazil's National Data Protection Authority (ANPD).

## 7. Minors

The service is intended for people aged 18 or older.

## 8. Changes to this policy

If this policy changes, we will let you know in the app before the change takes effect.
