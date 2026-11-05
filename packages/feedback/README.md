# @repo/feedback

Shared, UI-independent feedback code for MTGCubeRec and TCGRec.

The package owns bug-report and feature-request validation, normalized public
contracts, and the server-side client used by TCGRec to submit feedback to the
MTGCubeRec feedback authority. It deliberately does not own pages, CSS,
authentication, database access, or email delivery.

Browser code must submit to a same-origin route. Only server routes may
configure `MTGCUBEREC_URL` and use `createFeedbackClient` across origins.
