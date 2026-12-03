import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { parseCourse, parseXml } from '../services/courseParser.js';
import { CourseError, createCourseService } from '../services/courseService.js';
import { createCourseController } from '../controllers/courses.js';

const terms = '<schedule><calendarYears><calendarYearSummary><terms><termDetail><label>Spring 2027</label><publicIndicator>Y</publicIndicator></termDetail><termDetail><label>Fall 2027</label><publicIndicator>N</publicIndicator></termDetail></terms></calendarYearSummary></calendarYears></schedule>';
const subjects = '<term><subjects><subject id="CS">Computer Science</subject><subject id="MATH">Mathematics</subject></subjects></term>';
const listings = {
  CS: '<subject><courses><course id="225">Data Structures</course><course id="500">Advanced Computing</course></courses></subject>',
  MATH: '<subject><courses><course id="400">Data Analysis</course></courses></subject>',
};
const course = '<course id="CS 225"><label>Data Structures</label><creditHours>4 hours.</creditHours><courseSectionInformation>Prerequisite: CS 128.</courseSectionInformation><detailedSections><detailedSection id="12345"><sectionNumber>AL1</sectionNumber><sectionNotes>Restricted to CS majors.</sectionNotes><meetings><meeting><type code="LEC">Lecture</type><daysOfTheWeek>MWF</daysOfTheWeek><start>10:00AM</start><instructors><instructor>Instructor One</instructor></instructors></meeting></meetings></detailedSection><detailedSection id="67890"><sectionNumber>AD1</sectionNumber></detailedSection></detailedSections></course>';

function fakeFetch() {
  const calls = [];
  const fetcher = async (url) => {
    calls.push(url);
    let body;
    if (url.endsWith('schedule.xml?mode=summary')) body = terms;
    else if (url.endsWith('/2027/spring.xml')) body = subjects;
    else if (url.endsWith('/CS.xml')) body = listings.CS;
    else if (url.endsWith('/MATH.xml')) body = listings.MATH;
    else if (/\/(CS|MATH)\/(225|400|500)\.xml/.test(url)) body = course;
    return new Response(body || '', { status: body ? 200 : 404 });
  };
  return { calls, fetcher };
}

test('parses sections, restrictions, meetings, and missing fields', () => {
  const result = parseCourse(course, 'CS', '225');
  assert.equal(result.title, 'Data Structures');
  assert.equal(result.courseInformation, 'Prerequisite: CS 128.');
  assert.deepEqual(result.sections[0].restrictions, ['Restricted to CS majors.']);
  assert.equal(result.sections[0].meetings[0].type, 'Lecture');
  assert.deepEqual(result.sections[0].meetings[0].instructors, ['Instructor One']);
  assert.deepEqual(result.sections[1].meetings, []);
  const withNotes = parseCourse('<course><detailedSections><detailedSection id="1"><sectionText>See department website.</sectionText></detailedSection></detailedSections></course>', 'CS', '225');
  assert.deepEqual(withNotes.sections[0].restrictions, ['See department website.']);
  assert.throws(() => parseXml('<broken>'));
});

test('searches by course code, subject, and title with level filtering and cached listings', async () => {
  const { calls, fetcher } = fakeFetch();
  const service = createCourseService(fetcher);
  const exact = await service.search('2027-spring', 'CS225', 'all');
  assert.deepEqual(exact.courses.map((item) => item.number), ['225']);
  const subject = await service.search('2027-spring', 'CS', 'graduate');
  assert.deepEqual(subject.courses.map((item) => item.number), ['500']);
  const title = await service.search('2027-spring', 'data', 'undergraduate');
  assert.deepEqual(title.courses.map((item) => `${item.subject} ${item.number}`), ['CS 225', 'MATH 400']);
  assert.equal(calls.filter((url) => url.endsWith('/CS.xml')).length, 1);
});

test('reports invalid input, unavailable semesters, missing courses, and upstream failures', async () => {
  const service = createCourseService(fakeFetch().fetcher);
  await assert.rejects(() => service.search('2027-spring', 'x', 'all'), (error) => error instanceof CourseError && error.status === 400);
  await assert.rejects(() => service.search('2027-fall', 'CS225', 'all'), (error) => error.status === 400);
  await assert.rejects(() => service.getCourse('2027-spring', 'CS', '999', false), (error) => error.status === 404);
  const broken = createCourseService(async () => new Response('unavailable', { status: 503 }));
  await assert.rejects(() => broken.getTerms(), (error) => error.status === 502);
  const malformed = createCourseService(async () => new Response('<broken>', { status: 200 }));
  await assert.rejects(() => malformed.getTerms(), (error) => error.status === 502);
  const incomplete = createCourseService(async () => ({ ok: true, text: async () => { throw new Error('connection lost'); } }));
  await assert.rejects(() => incomplete.getTerms(), (error) => error.status === 502);
});

test('controller returns useful HTTP errors', async () => {
  const controller = createCourseController({
    search: async () => { throw new CourseError(400, 'Invalid search'); },
  });
  const app = express();
  app.get('/api/courses', controller.search);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/courses`);
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: 'Invalid search' });
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
