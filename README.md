# IlliniPlan

IlliniPlan is a UIUC schedule-planning project. This repository provides a React
frontend and an Express API. Course Search and Schedule Generator use public
UIUC Course Explorer data. Degree audits, walking distances, saved schedules,
and the AI assistant are not implemented yet.

Link: https://cs409finalproject-6gcf.onrender.com/

## Getting started

The client uses PapaParse to parse the historical UIUC GPA dataset. Install Node.js 20 or newer, then run these commands from the repository root:

```sh
npm install
npm install papaparse --workspace client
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

Choose a course to see its published meetings and restrictions, or add it to
Desired Courses without selecting a section. Courses, section preferences, and
generated plans live only in browser memory and are lost on refresh. They are
not registrations. Course Explorer's public API requires no credentials or
database. If the university API is unavailable, the UI shows an error rather
than substituting sample data.

Endpoints: `GET /api/courses/terms`, `GET /api/courses?term=2027-spring&q=CS225`,
`GET /api/courses/CS/225?term=2027-spring`, and
`GET /api/courses/CS/225/sections?term=2027-spring`. The optional `level`
parameter accepts `all`, `undergraduate`, or `graduate`. See
[HEURISTIC_EVALUATION.md](./HEURISTIC_EVALUATION.md) for evaluator tasks.

Authentication and database integration can be added later without changing the
current health endpoint.

## Schedule generator

Add courses for a semester, then open Schedule Generator. You can lock or exclude
sections, add breaks, choose class padding, and generate and browse plans. Save
plans to compare them under My Schedules. The API is `POST /api/schedules/generate`, with a JSON body containing
`term`, `courses` (`subject`, `number`, optional `lockedCrns` and
`excludedCrns` arrays), `breaks` (label, day codes `MTWRFSU`, start and end),
and numeric `padding` in minutes. Results are returned in bounded pages; a
limited search does not claim an exact total.

Sections with unknown meeting times, dates, or component types are excluded
with a warning. Different meeting dates are considered when checking conflicts.
Course Explorer does not provide complete structured component and section
pairing rules; the generator recognizes some published instructions and warns
that all combinations need verification. It treats each observed meeting type
as a required component, which may not reflect optional or alternative
components. Unrecognized pairing and co-registration rules are not verified,
so plans can include invalid combinations or omit valid ones. It cannot verify
registration eligibility, seats, or holds. Always check official requirements
through Student Self-Service before registering.

Saved schedules are stored in the browser's local storage, not in a database
or synced across devices.

### Degree Audit

The Degree Audit feature allows UIUC Computer Science students
to track their academic progress toward graduation through an
unofficial, personalized degree audit.

**Features:**
- View overall degree progress and completed credit hours.
- Add, edit, and remove previously taken courses.
- Search the UIUC course catalog to populate course information.
- Track completed, in-progress, AP, and transfer coursework.
- View fulfilled and remaining degree requirements by category.
- Calculate degree completion progress based on entered coursework.
- Manually assign courses to applicable elective and general
  education requirements.
- Save academic records to MongoDB using Google authentication,
  allowing users to access their coursework across sessions
  and devices.

**Implementation:**
- React frontend with dynamic progress indicators.
- Express REST API for degree requirement calculations.
- MongoDB Atlas and Mongoose for persistent academic records.
- Google ID token verification for user-specific database access.
- Integration with the UIUC course catalog.

## Historical Course GPA

IlliniPlan displays historical average GPA information for courses using the [UIUC GPA Dataset](https://github.com/wadefagen/datasets/).

Historical GPA information is displayed on both the course search cards and individual course details pages. This allows students to compare courses based on their historical grade distributions before adding them to a potential schedule. Once schedules are created, IlliniPlan calculates an overall GPA based on this historical GPA information. Courses without available historical data display an unavailable message.

The GPA dataset is separate from the Course Explorer API and does not require university API credentials.

## Citations
The following websites were consulted during the creation of this web app:

https://www.youtube.com/watch?v=GuHN_ZqHExs

https://marmelab.com/blog/2024/11/18/google-authentication-react.html

https://github.com/MomenSherif/react-oauth/issues/12

https://stackoverflow.com/questions/62823530/reactjs-axios-uncaught-in-promise-error-network-error-uncaught-typeerr

https://react.dev/warnings/invalid-hook-call-warning

https://www.npmjs.com/package/@react-oauth/google 

https://developers.google.com/identity/protocols/oauth2

https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid

## LLM Logs
in llm-logs.csv

