# Claude Code subagents: what the orchestrator relies on
Source: https://code.claude.com/docs/en/sub-agents · Retrieved: 13 Dec 2026

- A subagent is a Markdown file with YAML frontmatter (`name`, `description`, optional `tools`, `model`) in `.claude/agents/` (project) or `~/.claude/agents/` (user).
- Each subagent runs in **its own context window** with its own system prompt and tool access, which keeps the main conversation clean.
- Claude delegates based on the `description`; you can also call one explicitly (`@agent-<name>` or "use the <name> agent").
- `model` can be `opus`, `sonnet`, `haiku` or `inherit`.
- Several subagents can run **in parallel**; results come back to the calling thread.
- New agents created during a session may need a new session to load.
