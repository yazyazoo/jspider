# Remote TCS Follow

[Italiano](follow-log.it.md)

Follow is remote-only. JSpider performs the first Quick Workflow with every link selected by the operator. After TaskFlow confirms Start, JSpider sends one JSON document to `POST /api/follow/follows`. It does not keep remote Follow state or resend that request automatically.

The document contains the TMDB show and season, selected qualities and hosts, one source and reusable landing per quality, the RAR links consumed by the first run, the root workflow ID and its start time. Supported quality sets are one 1080p release, or one 2160p plus one 1080p release. Global Search keeps each quality bound to its own article and source version.

TCS owns every later run. It reads the saved landing, subtracts the union of RAR links already recorded in `follow_runs`, submits only the remaining links to JDownloader, then calls TaskFlow Create and Start and records the result. Italian availability, season-finale detection and Emby completion use the existing TCS logic.

There is no crash recovery, checkpoint, durable queue or automatic retry. If Submission, Create, Start or registration fails, the current error is shown to the operator. TCS records the failing phase and detail and sends one Telegram notification; an operator decides what to do next.

The ordinary Quick Workflow JSON remains diagnostic history only. TCS database state is authoritative for remote Follow.
