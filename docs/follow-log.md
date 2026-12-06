# Remote TCS Follow: log and outbox

[Italiano](follow-log.it.md)

Current Follow mode is remote-only. JSpider runs the first Quick Workflow with every operator-selected link, then registers the season with TCS only after TaskFlow Start is confirmed. TCS creates all later runs without reopening JSpider.

## Paired files

The log directory contains two adjacent files with the same stem:

```text
2026-12-06_show_s01_<uuid>.json
2026-12-06_show_s01_<uuid>.tcs.json
```

The first is the ordinary Quick Workflow log. The second is the durable TCS outbox and carries the same `registrationId`, created workflow, reusable sources/landings, selected qualities and URLs actually submitted. It never stores API tokens, cookies, browser sessions, site passwords or CAPTCHA responses.

The `.tcs.json` file is written after Create and before Start. `startAttempt: requested` is persisted immediately before the Start request; a failed write blocks Start. TCS registration begins only after confirmed Start.

## States and recovery

| State | Action |
| --- | --- |
| `awaiting_start` | inspect the workflow and repeat Start only when needed |
| `start_uncertain` | GET the workflow before any retry |
| `start_failed` | **Retry Start** |
| `pending` | **Retry TCS registration** |
| `manual_action_required` | fix configuration and retry registration only |
| `conflict` | manual intervention; no automatic retry |
| `registered` | Follow chain registered |

Recovery never repeats Submission or Create. Each incomplete outbox is listed separately and its filename is passed explicitly. The TaskFlow WebUI is not part of Follow recovery.

## Remote delta

JSpider no longer reads previous Follow logs or subtracts links locally. TCS stores every consumed RAR/REV URL for the chain, reads the reusable landing selected in the first run, and subtracts the union of all consumed URLs. This also covers uploaders that reuse the same `package.name`.

Supported quality sets are one 1080p release, or one 2160p plus one 1080p release. Article, `sourceVariantKey` and landing stay distinct per quality, including Global Search.

The ordinary Quick Workflow log may still expose the legacy diagnostic `followRun` section, but it is not remote Follow state.
