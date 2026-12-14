# OWASP essentials for this app
Source: https://owasp.org/www-project-top-ten/ · https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html · Retrieved: 13 Dec 2026

- Broken access control is the top web risk: check authorisation **on the server** for every request.
- Injection / XSS: never insert untrusted text with `innerHTML`; use `textContent`; set a Content-Security-Policy.
- Security misconfiguration: send `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, a strict `Referrer-Policy`.
