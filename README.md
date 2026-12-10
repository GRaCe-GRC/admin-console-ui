# admin-console-ui

Shared Angular admin console for all GRaCe-GRC projects: review, configuration and dashboards.

> **Status:** authorities dashboard at `/authorities` (create and delete authorities) and an
> authority page at `/authorities/<id>` (its frameworks, with coverage; create and delete
> frameworks), a framework page at `/frameworks/<id>` (its files, with coverage; create and
> delete files), a file page at `/files/<id>` (its original PDF: upload and download; its requirements as a tree; create and delete requirements; map controls to them) and the control library at `/control-library` (groups and controls; create and delete them) with a
> control page at `/controls/<id>` (its mapped requirements; map and unmap), loaded from
> `GET /api/dashboard`. Requirements, controls and mappings show their review status and can be
> approved, rejected or reopened; the review queue at `/review` lists everything pending.

## Stack
- Angular (latest stable at setup), TypeScript
- Node.js LTS, npm

## Getting started
The dashboard calls the [admin console service](https://github.com/GRaCe-GRC/admin-console-service).
`ng serve` proxies `/api` to it on `http://localhost:8082` (`proxy.conf.json`); start it first (see
its README).

```bash
npm ci
npm start          # ng serve → http://localhost:4200
```

## Lint, test and build
```bash
npm run lint
npm test -- --watch=false
npm run build
```

Branch verify runs the same commands on every push to a branch and on every pull request, through the
shared [Angular CI workflow](https://github.com/GRaCe-GRC/.github/blob/main/.github/workflows/angular-ci.yml) (`.github/workflows/branch-verify.yml`).

## Authorities dashboard
`/authorities` (the home page redirects there):

- A table of authorities: name, jurisdiction, number of frameworks, enabled, created at (UTC),
  created by
- A form to create one (name and jurisdiction, both required, at most 255 characters). Field errors
  from the server (`400`) are shown next to the fields; a duplicate name (`409`) shows the server's
  message.
- A delete confirmation. An authority that still has frameworks cannot be deleted: the dialog says
  so instead of offering Delete, and a `409` from the server shows its message.
- An edit (pencil) button on each row opens the same form as **Edit authority**, prefilled, with an
  `Enabled` switch → `PUT /api/dashboard/authorities/{id}` (name, jurisdiction, enabled), toast
  `Authority saved`. Field errors (`400`) and a duplicate name (`409`) are shown in the form; an
  authority that no longer exists (`404`) is explained and the list reloaded.

Each authority's name links to its page.

## Review status
Requirements, controls and mappings carry a review status (`status`, `reviewedBy`, `reviewedAt`,
`reviewComment` in `GET /api/dashboard`). It is shown as a pill wherever they are listed:
`Pending review` (amber), `Approved` (green), `Rejected` (red), or `Unknown` for a status this UI
does not know yet. Where an item is shown in detail (the selected requirement and its mapped
controls on the file page, the control and its mapped requirements on the control page), the latest
decision is shown too: "Rejected by admin-console on 10 Dec 2026, 09:30 UTC" and the comment, or "No
review recorded yet" for an item that was never reviewed (anything entered by hand starts
`APPROVED`).

Reviewing: a pending item has **Approve** and **Reject**, a decided one **Reopen** (sends it back to
`PENDING`). In lists (the requirement tree and the control table) only pending items have buttons
(in the tree also the `a` and `r` keys); Reopen is offered where the item is shown in detail (the
file page's requirement panel and mapped controls, the control page's summary and mapped
requirements). Each action opens a small dialog with an optional comment (at most 2000 characters,
with a counter) → `PUT /api/dashboard/{requirements|controls|mappings}/{id}/review` with
`{status, comment}` (`204`; `reviewedBy` is set by the service). After success: a toast
("Requirement approved", "Control rejected", "Mapping reopened"), the dashboard reloads and the
dialog closes. A `409` shows the server's message in the dialog (the status is already set, or a
mapping can only be approved once its requirement and control are approved) and reloads; a `404`
explains that the item no longer exists and reloads.

## Review queue
`/review` (the header's **Review** section):

- Counts of the pending requirements, controls and mappings
- Pending requirements (at every level) grouped by framework (a link to its page, with the
  authority) and file (a link to the file page); each with its provision, heading (a link to the
  file page) and text
- Pending controls and enhancements grouped by control group (a link to the group in the library;
  nested groups after their parent, ungrouped controls last); each with its reference, title (a
  link to the control page) and statement
- Pending mappings as requirement ↔ control (links to the file page and the control page), with the
  framework, the file and the rationale. A mapping whose requirement or control is not approved
  yet says "Approve the requirement and the control first."
- **Approve** and **Reject** on every item, with the same dialog, toasts and errors as on the other
  pages; after each review the dashboard reloads and the item leaves the queue
- "Nothing is waiting for review" when the queue is empty, and a short message for an empty section

## Authority page
`/authorities/<id>`:

- Breadcrumb Regulatory data › Authorities › the authority, and a summary: jurisdiction, status,
  created (date and by whom) and the number of frameworks
- A table of its frameworks: name and citation, short name, number of files, coverage (a bar,
  the percentage and `mapped/total`: approved lowest-level provisions with at least one approved
  mapping to an approved control, out of the approved lowest-level provisions; computed by the
  service),
  status and created date
- A form to create a framework (name required; short name and citation optional; at most 255
  characters each) → `POST /api/dashboard/frameworks` with the authority's id. Field errors (`400`)
  are shown next to the fields, a duplicate name (`409`) shows the server's message
- A delete confirmation (`DELETE /api/dashboard/frameworks/{id}`). A framework that still has files
  cannot be deleted: the dialog says so instead of offering Delete, and a `409` from the server
  shows its message
- Edit (pencil) buttons next to the authority's title and on each framework row open the create
  forms in edit mode, prefilled, with an `Enabled` switch → `PUT /api/dashboard/authorities/{id}`
  (name, jurisdiction, enabled) or `PUT /api/dashboard/frameworks/{id}` (name, short name, citation,
  enabled; a cleared short name or citation is sent as `null`). Field errors (`400`), duplicates
  (`409`) and `404` are shown in the form, as when creating; the status pills update after the reload
- An unknown id shows "Authority not found" with a link back to the authorities

Each framework's name links to its page.

## Framework page
`/frameworks/<id>`:

- Breadcrumb Regulatory data › the authority › the framework, and a summary: short name, citation,
  status and the coverage across its files (a wide bar)
- A table of its files: title and short id, version, publication date, the original's status
  (and its size once stored), number of requirements (at every level), coverage, a link to the
  source (new tab) and delete. A file awaiting its original has an upload button that opens the
  same upload dialog as the file page
- A form to create a file (title required, at most 255 characters; version, publication date and
  source URL optional; the source must start with `http://` or `https://`) →
  `POST /api/dashboard/files` with the framework's id. Field errors (`400`) are shown next to the
  fields
- A delete confirmation (`DELETE /api/dashboard/files/{id}`). A file that still has requirements
  cannot be deleted: the dialog says so instead of offering Delete, and a `409` from the server
  shows its message
- An edit (pencil) button on each file row opens the create form as **Edit file**, prefilled →
  `PUT /api/dashboard/files/{id}` (title, version, publication date, source URL; a cleared optional
  field is sent as `null`), toast `File saved`. Field errors (`400`), a `409` and a `404` are shown in
  the form
- An unknown id shows "Framework not found" with a link back to the authorities

Each file's title links to its page.

## File page
`/files/<id>`:

- Breadcrumb Regulatory data › the authority › the framework › the file, and a summary: version,
  publication date, a link to the source and the coverage (a wide bar). The pencil next to the
  title edits the file (the same form and `PUT` as on the framework page)
- The original PDF: its status (`Awaiting content`, `Stored`, `Ingested` or `Unknown`), and once
  stored its file name, size and stored date (UTC) with a Download link
  (`GET /api/dashboard/files/{id}/content`, saved under the original file name)
- While the file awaits its original, `Upload PDF` opens a dialog to choose a PDF. The browser
  checks it first (a `.pdf` file, `application/pdf`, not empty, at most 50 MB) and says why a file
  is refused; then `POST /api/dashboard/files/{id}/content` (multipart, one part `file`) with a
  progress bar, toast `Original uploaded`. The server's problem details are shown in the dialog:
  `400` (`errors.file` or the detail), `404` (the page reloads), `409` (the file already has other
  content: create a new file for a new version; the page reloads), `413`, `415` and `502`
- The requirements as a tree (`role="tree"`): provision, heading, text (two lines at most) and
  the number of mapped controls and its review status. The top level starts expanded; the chevron expands and collapses
  a node. Keyboard: up and down move, right expands or moves into the children, left collapses or
  moves to the parent, Home and End, Enter or Space selects, `e` edits, Delete asks to delete. Selecting a
  requirement highlights it
- `Unmapped only` shows the lowest-level provisions without a mapped control and their ancestors,
  all expanded; when there are none: "Every provision in this file has a mapped control."
- A form to create a requirement (provision required, heading at most 255 characters, text, and a
  parent: the selected requirement by default, or Top level) → `POST /api/dashboard/requirements`
  with the file's id. The new requirement is selected and its parent expanded. Field errors (`400`)
  are shown next to the fields; a duplicate provision (`409`) or a parent in another file (`400`)
  shows the server's message
- The pencil on each node opens the form as **Edit requirement**, prefilled with the provision,
  heading and text (the file and the parent cannot change, so the parent is not shown) →
  `PUT /api/dashboard/requirements/{id}`, toast `Requirement saved`; a cleared heading or text is sent
  as `null`. Field errors (`400`), a duplicate provision (`409`) and `404` are shown in the form
- A delete confirmation (`DELETE /api/dashboard/requirements/{id}`) from the bin on each node. A
  requirement that still has child requirements or mapped controls cannot be deleted: the dialog
  says so ("Remove them first") instead of offering Delete, and a `409` from the server shows its
  message
- Next to the tree, the selected requirement with its review status and latest review, and its
  mapped controls: control reference, title
  (a link to `/controls/<id>`), rationale or "No rationale recorded", the mapping's review status
  (and its latest review once there is one), a pencil that edits the
  rationale in a small dialog (`PUT /api/dashboard/mappings/{id}`; an empty rationale clears it,
  toast `Rationale saved`) and a button that removes the mapping (`DELETE /api/dashboard/mappings/{id}`)
- `Map control` opens a picker over every control of the library (searchable by reference or
  title) with an optional rationale; controls already mapped to the requirement are disabled.
  Picking one → `POST /api/dashboard/mappings`; a `409` (already mapped) shows the server's message
- An unknown id shows "File not found" with a link back to the authorities

## Control library
`/control-library` (the header's **Control library** section; **Regulatory data** leads to the
authorities):

- Breadcrumb Control library › the selected group, and the groups as a tree: nested groups are
  indented under their parent, each with its number of controls (enhancements included)
- The selected group's controls: reference, title, statement (two lines at most; the full text is
  the tooltip), its review status and the number of mapped requirements. Enhancements are indented under the control
  they enhance and say "Enhancement of <ref>"
- `/control-library/<group id>` selects a group; without an id the first group is selected.
  Controls without a group are listed under **Ungrouped controls** at the end of the tree
  (`/control-library/ungrouped`), shown only when there are some. An unknown id shows "Group not
  found"
- `+` on the groups card creates a group (optional parent group, reference and title, at most 255
  characters each) → `POST /api/dashboard/control-groups`; the new group is then selected
- `+` on the controls card creates a control in the selected group, or without a group from
  **Ungrouped controls** (optionally an enhancement of one of its controls; reference and title
  required, statement optional) → `POST /api/dashboard/controls`. In both forms field errors (`400`)
  are shown next to the fields and a duplicate reference (`409`) shows the server's message
- Delete on a group or a control (`DELETE /api/dashboard/control-groups/{id}`,
  `DELETE /api/dashboard/controls/{id}`) asks to confirm. A group with child groups or controls, or a
  control with enhancements or mapped requirements, cannot be deleted: the dialog says so ("It has 2
  mapped requirements. Remove them first, then delete this control.") instead of offering Delete,
  and a `409` from the server shows its message
- Edit (pencil) on a group or a control opens its form with the current values, titled "Edit …"
  with **Save** → `PUT /api/dashboard/control-groups/{id}` (parent group, reference, title) or
  `PUT /api/dashboard/controls/{id}` (group, parent control, reference, title, statement). A `PUT`
  replaces every field, so a cleared parent, group or statement is sent as `null`. The parent group
  choice leaves out the group itself and its child groups at any depth; the control's group can be
  changed (or removed), its parent is one of the controls of the chosen group except the control
  itself and its enhancements, and changing the group clears a parent that is not in it. A parent
  loop rejected by the server (`400`), field errors, a duplicate reference (`409`) and a missing
  group or control (`404`, the library is reloaded) are shown in the form. Toasts "Control group
  saved" and "Control saved"

Each control's title links to its page.

## Control page
`/controls/<id>`:

- Breadcrumb Control library › its group (or Ungrouped controls) › the control, the statement under
  the title, and a summary: group, enhancements (or the control it enhances), number of mapped
  requirements and of frameworks they belong to, and the control's review status with its latest
  review
- A table of the mapped requirements: framework and authority, provision and heading (a link to the
  file page `/files/<id>`) with the file's title, rationale, the mapping's review status (and its
  latest review once there is one), a button to edit the rationale and a
  button to remove the mapping (`DELETE /api/dashboard/mappings/{id}`)
- Edit rationale opens a small dialog with the current rationale → `PUT /api/dashboard/mappings/{id}`
  (`rationale`; an empty one is sent as `null` and clears it). Toast "Mapping saved"; a `404` says the
  mapping no longer exists and reloads
- **Map to requirement** opens a picker of the lowest-level provisions of every framework, searchable
  by provision, heading or framework name, with an optional rationale. Requirements already mapped
  to the control are disabled. Picking one sends `POST /api/dashboard/mappings`; a `409` from the
  server shows its message
- The edit button next to the title opens the same control form as the library (group, parent
  control, reference, title, statement) → `PUT /api/dashboard/controls/{id}`
- An unknown id shows "Control not found" with a link back to the control library

The data comes from one call, `GET /api/dashboard`, which returns the whole tree (authorities,
frameworks, files, requirements, coverage, mappings and the control library). `DashboardStore`
loads it once and every page reads it from there; after each create or delete the page calls
`reload()`. Writes go to their own endpoints (`POST`/`DELETE /api/dashboard/authorities`,
`/api/dashboard/frameworks`, `/api/dashboard/files`, `/api/dashboard/requirements`, `/api/dashboard/control-groups`, `/api/dashboard/controls` and
`/api/dashboard/mappings`).

## Project structure
Code is grouped by feature. Each component has its own folder with `.ts`, `.html`, `.scss` and
`.spec.ts`. Features are lazy-loaded from `app.routes.ts`.

```
src/
├── styles.scss                   theme tokens (light and dark), base styles, buttons, dialogs
├── testing/dialog.ts             test-only polyfill for <dialog> (jsdom has no showModal)
├── testing/file-input.ts         test-only helpers to choose a file in an <input type="file">
└── app/
    ├── app.*                     shell: header, router outlet, notifications; providers, routes
    ├── core/
    │   ├── auth/current-user.ts          the signed-in user (hard-coded: Compliance Expert)
    │   ├── dashboard/dashboard.ts        the GET /api/dashboard response types, shared by every feature
    │   ├── dashboard/dashboard-api.ts    GET /api/dashboard
    │   ├── dashboard/dashboard-store.ts  the loaded dashboard as signals, load() once and reload() after writes
    │   ├── http/problem-detail.ts        problem details: type and helpers to read detail and field errors
    │   ├── layout/app-header/            header band: logo, product name, sections, user
    │   ├── layout/logo-mark/             the three-node logo as inline SVG
    │   └── notifications/                Notifications service and the toast that shows it
    ├── shared/review/
    │   ├── review-status.ts              review status labels, tones, the latest decision, review targets, toasts and errors
    │   ├── review-status-pill/           presentational: the Pending review, Approved or Rejected pill
    │   ├── review-details/               presentational: who decided, when (UTC) and the comment
    │   ├── review-actions/               presentational: Approve and Reject, or Reopen
    │   └── review-dialog/                presentational: the review dialog with an optional comment
    └── features/
        ├── authorities/
        │   ├── authorities.routes.ts           feature routes: '' and ':id' at /authorities, ':id' at /frameworks and /files
        │   ├── models/                         Create/UpdateAuthorityRequest, Create/UpdateFrameworkRequest, Create/UpdateFileRequest (and the upload checks, status labels and sizes), Create/UpdateRequirementRequest, Create/UpdateMappingRequest
        │   ├── data-access/authority-api.ts    POST, PUT and DELETE /api/dashboard/authorities
        │   ├── data-access/framework-api.ts    POST, PUT and DELETE /api/dashboard/frameworks
        │   ├── data-access/file-api.ts         POST, PUT and DELETE /api/dashboard/files; POST .../files/{id}/content (upload with progress)
        │   ├── data-access/requirement-api.ts  POST, PUT and DELETE /api/dashboard/requirements
        │   ├── data-access/mapping-api.ts      POST, PUT and DELETE /api/dashboard/mappings
        │   ├── data-access/review-api.ts       PUT /api/dashboard/{requirements|mappings}/{id}/review
        │   ├── pages/authorities-dashboard/    page: counts, + button, create and delete dialogs, server errors
        │   ├── pages/authority-page/           page: breadcrumb, summary, frameworks, create and delete dialogs
        │   ├── pages/framework-page/           page: breadcrumb, summary, files, create and delete dialogs
        │   ├── pages/file-page/                page: breadcrumb, summary, requirements tree, mapped controls, dialogs
        │   └── components/
        │       ├── authority-table/            presentational: the table, a link, edit and delete actions per row
        │       ├── authority-delete-dialog/    presentational: the delete confirmation
        │       ├── authority-form/             presentational: the create and edit form and its validation
        │       ├── framework-table/            presentational: the frameworks of an authority
        │       ├── framework-delete-dialog/    presentational: the delete confirmation
        │       ├── framework-form/             presentational: the create and edit form and its validation
        │       ├── file-table/                 presentational: the files of a framework, their original's status, upload, edit and delete actions
        │       ├── file-delete-dialog/         presentational: the delete confirmation
        │       ├── file-form/                  presentational: the create and edit form and its validation
        │       ├── file-upload-dialog/         presentational: choose and check a PDF, upload progress and errors
        │       ├── requirement-tree/           presentational: the requirements tree, its keyboard, filter, edit and delete
        │       ├── requirement-delete-dialog/  presentational: the delete confirmation
        │       ├── requirement-form/           presentational: the create and edit form, its parent choice and validation
        │       ├── mapped-controls-panel/      presentational: the mapped controls of a requirement, edit and remove
        │       ├── rationale-form/             presentational: the rationale of a mapping, edited in a dialog
        │       ├── control-picker/             presentational: the searchable control picker with a rationale
        │       └── coverage-bar/               presentational: coverage as a bar, a percentage and mapped/total
        ├── control-library/
        │   ├── control-library.routes.ts       feature routes, lazy-loaded at /control-library ('' and ':groupId')
        │   │                                   and at /controls (':id')
        │   ├── models/                         control-tree (groups and controls in tree order, with their depth),
        │   │                                   requirement-option (the provisions to map to),
        │   │                                   subtreeIds (a group or control and everything under it),
        │   │                                   Create/UpdateControlGroupRequest, Create/UpdateControlRequest, Create/UpdateMappingRequest
        │   ├── data-access/control-group-api.ts  POST, PUT and DELETE /api/dashboard/control-groups
        │   ├── data-access/control-api.ts      POST, PUT and DELETE /api/dashboard/controls
        │   ├── data-access/mapping-api.ts      POST, PUT and DELETE /api/dashboard/mappings
        │   ├── data-access/review-api.ts       PUT /api/dashboard/{controls|mappings}/{id}/review
        │   ├── pages/control-library-page/     page: breadcrumb, groups tree, the selected group's controls, dialogs
        │   ├── pages/control-page/             page: breadcrumb, summary, mapped requirements, the map picker and edit dialogs
        │   └── components/
        │       ├── control-group-tree/         presentational: the groups, a link, edit and delete actions per group
        │       ├── control-table/              presentational: the controls and their enhancements, edit and delete actions
        │       ├── control-group-form/         presentational: the group create and edit form and its validation
        │       ├── control-form/               presentational: the control create and edit form, its group and parent choices
        │       ├── library-delete-dialog/      presentational: the delete confirmation for groups and controls
        │       ├── mapped-requirement-table/   presentational: a control's mapped requirements, edit and remove actions
        │       ├── mapping-rationale-form/     presentational: the rationale edit form
        │       └── requirement-picker/         presentational: the searchable requirement list and rationale
        └── review/
            ├── review.routes.ts                feature routes, lazy-loaded at /review
            ├── models/review-queue.ts          the pending requirements, controls and mappings from the dashboard
            ├── data-access/review-api.ts       PUT /api/dashboard/{requirements|controls|mappings}/{id}/review
            ├── pages/review-page/              page: counts, the three lists, the review dialog
            └── components/
                ├── pending-requirements/       presentational: pending requirements by framework and file
                ├── pending-controls/           presentational: pending controls by group
                └── pending-mappings/           presentational: pending mappings as requirement ↔ control
```

Colours, fonts and shadows are CSS custom properties in `styles.scss`, with dark values under
`prefers-color-scheme: dark` (or `data-theme="dark"` on the root element). Components only use the
tokens. Fonts are Plus Jakarta Sans and JetBrains Mono from Google Fonts, with system fallbacks.

| Folder | Contains |
|---|---|
| `core/` | Code used by the whole app |
| `shared/` | Presentational code used by more than one feature |
| `features/<feature>/models` | Types |
| `features/<feature>/data-access` | HTTP services |
| `features/<feature>/pages` | Routed components that use services |
| `features/<feature>/components` | Presentational components: inputs and outputs only |

## Versions and images
Versions follow semantic versioning and come from the commit messages. Every merge to `main`
runs `.github/workflows/release.yml`: the CI again, then the shared
[release workflow](https://github.com/GRaCe-GRC/.github/blob/main/.github/workflows/README.md#release):

| Commit | Release |
|---|---|
| `fix: GRC-<n>: ...` | Patch |
| `feat: GRC-<n>: ...` | Minor |
| `chore:`, `docs:`, ... | No release |

A release creates the `vX.Y.Z` tag, a GitHub Release with notes, and the image
`ghcr.io/grace-grc/admin-console-ui:<version>` (also tagged `latest`, for `linux/amd64` and
`linux/arm64`). The release build sets the version in `package.json` without committing it.

The image serves the built app with nginx on port 80. Requests to `/api/` go to the admin
console service; every other path returns the app, so routes work on reload. Requests to `/api/`
may be up to 51 MB (`client_max_body_size`), so a 50 MB PDF upload reaches the service.

| Environment variable | Default |
|---|---|
| `ADMIN_CONSOLE_SERVICE_URL` | `http://admin-console-service:8080` |

nginx stops at startup if that host cannot be resolved. To run the image against a service on
your machine:

```bash
docker run --rm -p 4200:80 -e ADMIN_CONSOLE_SERVICE_URL=http://host.docker.internal:8080 \
  ghcr.io/grace-grc/admin-console-ui:latest
```

## Architecture
This console serves all three projects. Their architecture diagrams show one admin console
per project; those are delivered as this single shared application. See the
[GRaCe-GRC documentation hub](https://github.com/GRaCe-GRC/GRaCe-GRC-docs).

## Contributing
See the organization's [contributing guide](https://github.com/GRaCe-GRC/.github/blob/main/CONTRIBUTING.md).
Commit messages use Conventional Commits with the ticket ID, for example
`feat: GRC-12: add review queue page`.

## License
Licensed under the [Apache License 2.0](LICENSE).
