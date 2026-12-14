# Playwright essentials
Source: https://playwright.dev/docs/intro · https://playwright.dev/docs/mock · Retrieved: 13 Dec 2026

- `page.setViewportSize({width:390,height:844})` for phone layout.
- `page.route('**/api/fema**', r => r.fulfill({json: …}))` mocks network calls.
- Check horizontal scroll: `document.documentElement.scrollWidth <= innerWidth`.
