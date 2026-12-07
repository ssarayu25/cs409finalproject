import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateSchedules } from '../services/scheduleGenerator.js';
import app from '../app.js';

function section(crn, type, days, start, end, extra = {}) {
  return {
    crn, number: extra.number || crn, startDate: extra.startDate || '01-19-27Z', endDate: extra.endDate || '05-05-27Z',
    restrictions: extra.restrictions || [],
    meetings: [{ typeCode: type, type, days, start, end, dateRange: '', instructors: [] }],
  };
}
function course(subject, sections) {
  return { subject, number: '101', title: subject, sections };
}
function input(courses, extra = {}) {
  return { term: '2027-spring', courses: courses.map((c) => ({ subject: c.subject, number: c.number })), padding: 0, breaks: [], ...extra };
}

test('generates all complete non-overlapping combinations', () => {
  const courses = [
    course('CS', [section('11111', 'LEC', 'M', '9:00AM', '9:50AM'), section('11112', 'LEC', 'T', '9:00AM', '9:50AM')]),
    course('STAT', [section('22221', 'LEC', 'W', '9:00AM', '9:50AM'), section('22222', 'LEC', 'R', '9:00AM', '9:50AM')]),
  ];
  const result = generateSchedules(input(courses), courses);
  assert.equal(result.total, 4);
  assert.equal(result.schedules.length, 4);
  assert.ok(result.schedules.every((schedule) => schedule.length === 2));
});

test('prunes conflicts, respects multiple days, padding, and breaks', () => {
  const courses = [
    course('CS', [section('11111', 'LEC', 'MWF', '9:00AM', '9:50AM')]),
    course('STAT', [
      section('22221', 'LEC', 'F', '9:30AM', '10:20AM'),
      section('22222', 'LEC', 'M', '10:00AM', '10:50AM'),
      section('22223', 'LEC', 'T', '9:00AM', '9:50AM'),
    ]),
  ];
  const result = generateSchedules(input(courses, { padding: 15, breaks: [{ days: 'T', start: '08:00', end: '10:00', label: 'Work' }] }), courses);
  assert.equal(result.total, 0);
  assert.equal(generateSchedules(input(courses, { padding: 10 }), courses).total, 2);
});

test('requires each component and respects published pairing, locks, and exclusions', () => {
  const note = 'Students in this course will need to register for one lecture and one discussion section, with both having the same starting letter of the section name.';
  const courses = [course('STAT', [
    section('11111', 'LEC', 'M', '9:00AM', '9:50AM', { number: 'LL1', restrictions: [note] }),
    section('11112', 'LEC', 'M', '10:00AM', '10:50AM', { number: 'UL1', restrictions: [note] }),
    section('22221', 'DIS', 'T', '9:00AM', '9:50AM', { number: 'LD1', restrictions: [note] }),
    section('22222', 'DIS', 'T', '10:00AM', '10:50AM', { number: 'UD1', restrictions: [note] }),
  ])];
  const prefs = input(courses);
  assert.equal(generateSchedules(prefs, courses).total, 2);
  prefs.courses[0].lockedCrns = ['11111'];
  assert.deepEqual(generateSchedules(prefs, courses).schedules[0].map((item) => item.section.crn).sort(), ['11111', '22221']);
  prefs.courses[0].excludedCrns = ['22221'];
  assert.equal(generateSchedules(prefs, courses).total, 0);
  prefs.courses[0].excludedCrns = ['22221', '22222'];
  assert.equal(generateSchedules(prefs, courses).total, 0);
});

test('accounts for actual meeting dates and weekdays', () => {
  const courses = [
    course('CS', [section('11111', 'LEC', 'M', '9:00AM', '10:00AM', { endDate: '02-28-27Z' })]),
    course('STAT', [section('22221', 'LEC', 'M', '9:00AM', '10:00AM', { startDate: '03-01-27Z' })]),
  ];
  assert.equal(generateSchedules(input(courses), courses).total, 1);
  courses[1].sections[0].startDate = '02-01-27Z';
  assert.equal(generateSchedules(input(courses), courses).total, 0);
});

test('does not conflict when the shared date range contains no matching weekday', () => {
  const courses = [
    course('CS', [section('11111', 'LEC', 'M', '9:00AM', '10:00AM', { startDate: '02-01-27Z', endDate: '02-03-27Z' })]),
    course('STAT', [section('22221', 'LEC', 'M', '9:00AM', '10:00AM', { startDate: '02-02-27Z', endDate: '02-07-27Z' })]),
  ];
  assert.equal(generateSchedules(input(courses), courses).total, 1);
});

test('excludes uncertain times and enforces bounded result pages', () => {
  const courses = [course('CS', [
    section('11111', 'LEC', '', '', ''),
    ...Array.from({ length: 10 }, (_, i) => section(String(20000 + i), 'LEC', 'M', '9:00AM', '9:50AM')),
  ])];
  const result = generateSchedules(input(courses, { limit: 3 }), courses);
  assert.equal(result.schedules.length, 3);
  assert.equal(result.total, null);
  assert.equal(result.hasMore, true);
  assert.match(result.warnings[0], /excluded/);
  const next = generateSchedules(input(courses, { offset: 3, limit: 3 }), courses);
  assert.notEqual(result.schedules[0][0].section.crn, next.schedules[0][0].section.crn);
});

test('requires a published laboratory component and rejects unverified missing meetings', () => {
  const c = course('CS', [
    section('11111', 'LEC', 'MWF', '9:00AM', '9:50AM'),
    section('22221', 'LAB', 'R', '1:00PM', '2:50PM'),
  ]);
  c.scheduleInformation = 'Students must register for one lecture and one laboratory section.';
  assert.equal(generateSchedules(input([c]), [c]).schedules[0].length, 2);
  c.sections[1].meetings[0].start = '';
  const result = generateSchedules(input([c]), [c]);
  assert.equal(result.total, 0);
  assert.ok(result.warnings.some((warning) => /excluded/.test(warning)));
});

test('recognizes explicit lecture-to-discussion prefix instructions', () => {
  const note = 'When registering for the AL1 lecture, you must also select an AD_ discussion section.';
  const c = course('ECON', [
    section('11111', 'LEC', 'M', '9:00AM', '9:50AM', { number: 'AL1', restrictions: [note] }),
    section('22221', 'DIS', 'T', '9:00AM', '9:50AM', { number: 'ADA' }),
    section('22222', 'DIS', 'T', '10:00AM', '10:50AM', { number: 'BDA' }),
  ]);
  const result = generateSchedules(input([c]), [c]);
  assert.equal(result.total, 1);
  assert.deepEqual(result.schedules[0].map((item) => item.section.number).sort(), ['ADA', 'AL1']);
});

test('bounds large searches without claiming a total', () => {
  const courses = ['CS', 'STAT', 'ECON', 'MATH'].map((subject, courseIndex) =>
    course(subject, Array.from({ length: 20 }, (_, i) =>
      section(String(10000 + courseIndex * 100 + i), 'LEC', ['M', 'T', 'W', 'R'][courseIndex], '9:00AM', '9:50AM'))));
  const result = generateSchedules(input(courses, { limit: 5 }), courses);
  assert.equal(result.schedules.length, 5);
  assert.equal(result.hasMore, true);
  assert.equal(result.total, null);
});

test('rejects invalid and duplicate inputs', () => {
  const courses = [course('CS', [section('11111', 'LEC', 'M', '9:00AM', '9:50AM')])];
  assert.throws(() => generateSchedules(input([], {}), []), /between 1 and 10/);
  assert.throws(() => generateSchedules(input([courses[0], courses[0]]), [courses[0], courses[0]]), /Duplicate/);
  assert.throws(() => generateSchedules(input(courses, { breaks: [{ days: 'M', start: '10:00', end: '09:00', label: '' }] }), courses), /break/);
});

test('schedule endpoint rejects invalid requests without fetching courses', async () => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/schedules/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ term: '2027-spring', courses: [], breaks: [], padding: 0 }),
    });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /between 1 and 10/);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
