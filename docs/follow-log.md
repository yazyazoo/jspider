# Remote Follow

[Italiano](follow-log.it.md)

JSpider performs the first Quick Workflow with the selected links. After a confirmed Start, it sends the document to the private `POST /api/follow/follows` endpoint. After a timeout or transient failure it retries registration once using the same root ID and request body.

The document contains the TMDB show and season, selected qualities and hosts, one source and reusable landing per quality, the RAR links consumed by the first run, the root workflow ID and its start time. Supported quality sets are one 1080p release, or one 2160p plus one 1080p release. Global Search keeps each quality bound to its own article and source version.

Follow handles later runs and keeps the authoritative state in its own database. JSpider includes `submittedEpisodes` when the submitted archive names identify every episode.

The Quick Workflow JSON is diagnostic history. On `409 registration_conflict`, check the root workflow in the Follow WebUI and compare the registration data.
