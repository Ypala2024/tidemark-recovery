# Decision records

| # | Decision | Why |
|---|---|---|
| D1 | PWA on Netlify, static front end + Netlify Functions, no other servers | Free, simple, installable, matches the course stack |
| D2 | Data: OpenFEMA (declarations) + NWS (alerts). Both free, no key | Guide requires a free, no-key API; both are official government sources |
| D3 | Damage log stays on the device (localStorage) + print/PDF export | Private evidence, no database cost, works offline |
| D4 | Deadlines are information, not legal advice; each shows its statute | Accuracy and trust |
| D5 | Supabase login (email + Google); only `super_admin` may use the Agents page | Agents can change code and spend API credits |
| D6 | Approve commits straight to `main` | Same as the course demo; Netlify redeploys |
| D7 | Fine-grained GitHub token, this repo only, Contents read/write | Least privilege |
| D8 | Agents may edit only `public/**` (not `_headers`) and `knowledge/**` | Agents can't change functions, secrets or their own rules |
| D9 | Netlify Free plan | Cost |
