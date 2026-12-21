# Same-origin API
GET /api returns null when anonymous, otherwise user, data, today and provider. Responses are private and uncached. POST /api expects JSON with the session cookie and matching browser origin. Error responses contain error. Refresh GET after successful mutations.

- Login sends op login, login and password. Logout sends op logout.
- Assistant sends op ask and question. Response includes title, range, source, provider and rows.
- Changes send op write and payload. The table must appear in the current user's tables. See lib/catalog.ts for allowed field names and options. Send numeric relation IDs, local dates and rupee amounts. An omitted action means save. Include id for supported edits.

```json
{"op":"write","payload":{"table":"receipt","values":{"line":7,"units":2}}}
```
```json
{"op":"write","payload":{"table":"receipt","id":16,"action":"Approve"}}
```

Use actual IDs from GET. Other transitions include Reject, Pay, Resolve, Complete and Verify. The attendance table supports Check in and Check out. Batch import accepts up to 200 product, variant or movement creates atomically. On conflict refresh before retrying.