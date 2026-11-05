# @repo/mtg-auth

Shared, UI-independent authentication code for MTGCubeRec and TCGRec.

The package owns OTP request validation and normalization, the injected
single-use OTP lifecycle, safe local return paths, and the server-side client
used by TCGRec to call MTGCubeRec's account service. It deliberately does not
own pages, CSS, database access, Redis configuration, email/SMS providers, or
NextAuth configuration; those adapters remain in `mtg-main`.

TCGRec browser code must call its same-origin `/api/auth/*` routes. Only those
server routes may configure `MTGCUBEREC_URL` and use the account client.
