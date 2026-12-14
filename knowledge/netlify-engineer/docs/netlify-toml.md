# netlify.toml essentials
Source: https://docs.netlify.com/build/configure-builds/file-based-configuration/ · https://docs.netlify.com/build/functions/optional-configuration/ · Retrieved: 13 Dec 2026

```toml
[build]
  publish = "public"
[functions]
  directory = "netlify/functions"
  included_files = [".claude/agents/**", "knowledge/**"]
[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "DENY"
```
`included_files` bundles extra files with functions so they can read them at runtime.
