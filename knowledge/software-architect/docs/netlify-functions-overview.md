# Netlify Functions: what shapes the architecture
Source: https://docs.netlify.com/build/functions/overview/ · https://docs.netlify.com/build/functions/get-started/ · Retrieved: 13 Dec 2026

- Functions are serverless and deploy with the site from `netlify/functions/`.
- Modern syntax: default-export an async handler that takes a `Request` and returns a `Response`; `export const config = { path: "/api/x" }` sets a custom route.
- Synchronous functions have a **60-second** execution limit; background functions run up to 15 minutes but don't return a response to the caller.
- Environment variables set in the Netlify UI are available to functions at runtime.
