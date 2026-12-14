# GitHub REST: repository contents
Source: https://docs.github.com/en/rest/repos/contents · Retrieved: 13 Dec 2026

- `GET /repos/{owner}/{repo}/contents/{path}?ref=main` → JSON with `sha` and base64 `content` (404 if new file).
- `PUT /repos/{owner}/{repo}/contents/{path}` body `{message, content: base64, branch: "main", sha?}`. `sha` is required when updating an existing file.
- Headers: `Authorization: Bearer <token>`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28`.
- Each PUT is one commit.
