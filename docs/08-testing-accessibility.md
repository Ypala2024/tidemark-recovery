# 8. Testing and accessibility

- **Unit tests (Node `node:test`):** deadline calculator, FEMA row parsing, path allow-list, change-block parser.
- **Browser tests (Playwright):** home loads on a 390 px phone with no horizontal scroll; county picker works with mocked `/api/*`; damage log saves and survives reload; Agents page shows sign-in when logged out.
- **Accessibility:** WCAG 2.2 AA: 4.5:1 text contrast (glass panels get a solid enough backing), visible focus, real `<button>`/`<label>`, `prefers-reduced-motion` respected, touch targets ≥ 44 px.

Sources: https://playwright.dev/docs/intro · https://www.w3.org/WAI/WCAG22/quickref/ (retrieved 13 Dec 2026)
