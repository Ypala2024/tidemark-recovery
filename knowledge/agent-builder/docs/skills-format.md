# Skills format
Source: https://code.claude.com/docs/en/skills · Retrieved: 13 Dec 2026

- A skill is a folder with `SKILL.md`: YAML frontmatter `name` and `description`, then instructions.
- Project skills: `.claude/skills/<name>/SKILL.md`. Claude loads a skill when its description matches the task.
- Keep each skill focused on one convention; supporting files can sit next to `SKILL.md`.
