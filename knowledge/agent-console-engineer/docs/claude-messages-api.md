# Claude Messages API
Source: https://docs.claude.com/en/api/messages · https://docs.claude.com/en/docs/about-claude/models · Retrieved: 13 Dec 2026

```
POST https://api.anthropic.com/v1/messages
x-api-key: $ANTHROPIC_API_KEY
anthropic-version: 2023-06-01
content-type: application/json

{"model":"claude-sonnet-5-5","max_tokens":2000,"system":"...","messages":[{"role":"user","content":"..."}]}
```
Response: `content` is an array of blocks; text is in blocks with `type: "text"`. `usage` reports input/output tokens.
Model IDs used: `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-4-5-20251001`.
