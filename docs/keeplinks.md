English | [Italiano](keeplinks.it.md)

# Keeplinks: manual unlock experiment

The manual flow was verified in Brave on Borgo: JSpider recovered 17 links
after human CAPTCHA confirmation. Automated checks use simulated pages.

Keeplinks landing pages with the new link-list layout are supported alongside the existing lists and text boxes. JSpider reads links within the container result area without executing page scripts; selectors are configured in `src/collectors/keeplinks/config.json`.

## Operator flow

1. Open a supported article and JSpider.
2. Select a version containing Keeplinks containers. Candidate preselection
   never opens containers or loads challenges.
3. Press **Sblocca Keeplinks** on that version's card.
4. JSpider opens its own background support tab to preserve the container's
   browser session. It submits the Proceed form when needed.
5. The CAPTCHA image appears inside the version card. Enter its text and press
   **Conferma codice**. **Rigenera** requests a new image, invalidating the old code.
6. An already unlocked browser session returns archive links directly.
   A rejected code displays a new challenge. Errors or unrecognized responses
   never become valid archive links.
7. Once direct Filestore or Terabytez URLs are available, JSpider adds them to
   that version only and closes its own support tab. The confirmation and link
   count remain inside the unlocked version card.
8. Continue with normal version confirmation and Quick Workflow.

Unlocking never submits links to JD or TaskFlow. Deselecting a version cancels
its session, and late responses are ignored. Tabs opened by the operator are
not reused or closed.

## Experiment boundaries

- No OCR or code guessing.
- No local bridge or Node service required at runtime.
- Only the observed Keeplinks textual CoolCaptcha flow is supported.
- Origins and limits live in `src/collectors/keeplinks/config.json`.
- Separate `src/collectors/keeplinks/` modules handle the container; the
  background owns support tabs and the sidebar renders the manual panel.
- POST response pages are parsed without executing their scripts.
- Container access passwords and other CAPTCHA types remain unsupported here.
  Filecrypt uses its [own separate flow](filecrypt.md).
- Reloading JSpider or changing articles may require another unlock.
- Additional site checks produce an error rather than submitting anything to
  a workflow.
