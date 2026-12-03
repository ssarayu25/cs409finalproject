# IlliniPlan

IlliniPlan is a UIUC schedule-planning project. This repository provides a React
frontend and an Express API. Course Search retrieves public UIUC Course Explorer
data. Schedule generation, degree audits, walking distances, saved schedules,
and the AI assistant are not implemented yet.

## Getting started

Install Node.js 20 or newer, then run these commands from the repository root:

```sh
npm install
npm run dev
```

Open the Vite URL printed in the terminal (normally http://localhost:5173).
The Express API runs on port 3001. Vite forwards `/api` requests to it, so
http://localhost:5173/api/health and http://localhost:3001/api/health both
return the health response. Stop both servers with Ctrl+C.

To run either application separately:

```sh
npm run dev --workspace client
npm run dev --workspace server
```

The backend accepts an optional `PORT` environment variable. If you change it,
also update the Vite proxy target in `client/vite.config.js`.

## Validation

```sh
npm test
npm run build
```

## Project structure

- `client/src/components/`: shared navigation, buttons, cards, and layouts.
- `client/src/pages/`: homepage and individual feature placeholders. Add a
  route in `client/src/App.jsx` when introducing a page.
- `client/src/services/`: frontend API helpers. The health helper uses the
  Vite proxy during development.
- `client/src/styles/`: shared styles and UIUC colors.
- `server/routes/`, `server/controllers/`, `server/services/`: Express routes,
  request handling, and Course Explorer integration.
- `server/models/`: reserved for future MongoDB models. No database connection
  or credentials are required for the foundation.

## Course search

Search from the homepage or Courses using a subject, course code, or title.
The semester selector lists public terms from Course Explorer. Level filtering
uses the course number (below 500 for undergraduate, 500 and above for
graduate); it is not an eligibility determination. Results are limited to the
first 30 matches; refine the search to see others. Because Course Explorer does
not expose a title-search endpoint, the first title search in a semester loads
the public subject listings and can take longer. Responses are cached in memory
for 15 minutes.

Choose a course to see its published meetings and restrictions. Section
selections live only in browser memory, are lost on refresh, and are not course
registrations. My Schedule displays these temporary selections but does not
generate a schedule. Course Explorer's public API requires no credentials or
database. If the university API is unavailable, the UI shows an error rather
than substituting sample data.

Endpoints: `GET /api/courses/terms`, `GET /api/courses?term=2027-spring&q=CS225`,
`GET /api/courses/CS/225?term=2027-spring`, and
`GET /api/courses/CS/225/sections?term=2027-spring`. The optional `level`
parameter accepts `all`, `undergraduate`, or `graduate`. See
[HEURISTIC_EVALUATION.md](./HEURISTIC_EVALUATION.md) for evaluator tasks.

Authentication and database integration can be added later without changing the
current health endpoint.
