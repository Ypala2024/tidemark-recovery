---
name: agent-console-protocol
description: The contract between the Agents page, the agent-chat function and the agent-commit function: how agents propose changes and how approved changes are committed. Use for any Agents-page work.
---

# agent-console-protocol

## Proposing a change
An agent that wants to change files ends its reply with exactly one block:
````
```change
{"summary":"Make wind over 20 mph lower the score more","files":[{"path":"public/js/deadlines.js","content":"<full new file>"}]}
```
````
- Full file content, not a patch. Max 5 files, 200 KB each.
- Allowed paths: `public/**` (except `public/_headers`, `public/_redirects`) and `knowledge/**`.
- Commit message: `agents(<agent-name>): <summary>`.

## Approve flow
Browser shows the diff → admin clicks Approve → POST `/api/agent-commit` `{agent, summary, files}` → server re-checks role + allow-list → for each file GET sha, PUT content to `main` → returns commit URLs → Netlify redeploys (about 1 minute).
