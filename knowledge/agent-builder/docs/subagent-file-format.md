# Subagent file format
Source: https://code.claude.com/docs/en/sub-agents · Retrieved: 13 Dec 2026

```yaml
---
name: security-engineer          # lowercase, hyphens
description: When to use it      # Claude routes on this text
tools: Read, Grep, Glob          # omit = inherit all tools
model: opus                      # opus | sonnet | haiku | inherit
---
System prompt in Markdown below the frontmatter.
```
Project agents live in `.claude/agents/` and are checked into git so the whole team shares them.
