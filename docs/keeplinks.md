English | [Italiano](keeplinks.it.md)

# Keeplinks: manual verification on the original page

JSpider no longer mirrors the CAPTCHA in the sidebar and never submits Keeplinks forms. Verification stays on the original container page.

## Operator flow

1. Select an offer containing Keeplinks in the sidebar or Global Search.
2. Press **Sblocca Keeplinks**. JSpider opens its own visible Keeplinks tab.
3. Complete the site's verification in that tab.
4. JSpider checks the unlocked page and extracts only supported Filestore and Terabytez URLs.
5. Once links are found, it closes only the tab it created and returns to the originating sidebar or Global Search page.
6. Links are attached only to the offer that launched the flow. Nothing is sent to JD or TaskFlow.

**Apri verifica Keeplinks** focuses the tab again when needed. Deselecting the offer cancels the wait and closes JSpider's owned tab. Tabs opened manually by the operator are neither reused nor closed.

## Boundaries

- CAPTCHA and challenges remain entirely on the original Keeplinks page.
- No OCR, widget copy, automatic challenge attempt, or FlareSolverr is used in this path.
- The parser reads already unlocked lists and text boxes using selectors from `src/collectors/keeplinks/config.json`.
- Closed tabs, navigation changes, timeouts, and unrecognized responses produce explicit errors.
- The flow uses the current browser session and does not require the local bridge.
- Keeplinks is not allowed for **Follow season** because its unlock cookies can expire before later runs.
