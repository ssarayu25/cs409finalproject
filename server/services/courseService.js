import { parseCourse, parseCourseList, parseSubjects, parseTerms } from './courseParser.js';

const BASE_URL = 'https://courses.illinois.edu/cisapp/explorer/schedule';
const CACHE_TIME = 15 * 60 * 1000;
const MAX_RESULTS = 30;

export class CourseError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function mapConcurrent(items, limit, callback) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await callback(items[index]);
    }
  }));
  return results;
}

export function createCourseService(fetchImpl = fetch) {
  const cache = new Map();
  const pending = new Map();

  async function getXml(path) {
    const cached = cache.get(path);
    if (cached && cached.expires > Date.now()) return cached.value;
    if (pending.has(path)) return pending.get(path);

    const request = (async () => {
      let response;
      try {
        response = await fetchImpl(`${BASE_URL}${path}`, { signal: AbortSignal.timeout(20000) });
      } catch {
        throw new CourseError(502, 'Course Explorer could not be reached. Please try again.');
      }
      if (response.status === 404) throw new CourseError(404, 'Course or subject not found for this semester.');
      if (!response.ok) throw new CourseError(502, 'Course Explorer is temporarily unavailable. Please try again.');
      let value;
      try {
        value = await response.text();
      } catch {
        throw new CourseError(502, 'Course Explorer returned an incomplete response. Please try again.');
      }
      if (cache.size >= 1000) cache.delete(cache.keys().next().value);
      cache.set(path, { value, expires: Date.now() + CACHE_TIME });
      return value;
    })();
    pending.set(path, request);
    try {
      return await request;
    } finally {
      pending.delete(path);
    }
  }

  async function readParsed(path, parse) {
    const xml = await getXml(path);
    try {
      return parse(xml);
    } catch {
      cache.delete(path);
      throw new CourseError(502, 'Course Explorer returned an unexpected response. Please try again.');
    }
  }

  const getTerms = () => readParsed('.xml?mode=summary', parseTerms);

  async function validateTerm(term) {
    if (typeof term !== 'string' || !/^\d{4}-(winter|spring|summer|fall)$/.test(term)) {
      throw new CourseError(400, 'Choose a valid semester in YYYY-term format.');
    }
    if (!(await getTerms()).some((item) => item.value === term)) {
      throw new CourseError(400, 'This semester is not available from Course Explorer.');
    }
    return term.replace('-', '/');
  }

  function validateCourse(subject, number) {
    if (!/^[A-Z]{2,4}$/.test(subject) || !/^\d{1,5}$/.test(number)) {
      throw new CourseError(400, 'Enter a valid subject and course number.');
    }
  }

  async function getCourse(term, subject, number, withSections = false) {
    validateCourse(subject, number);
    const termPath = await validateTerm(term);
    const path = `/${termPath}/${subject}/${number}.xml${withSections ? '?mode=detail' : ''}`;
    return readParsed(path, (xml) => parseCourse(xml, subject, number));
  }

  async function search(term, query, level) {
    if (typeof query !== 'string' || query.trim().length < 2 || query.length > 80 || /[\x00-\x1f]/.test(query)) {
      throw new CourseError(400, 'Enter a search of 2 to 80 characters.');
    }
    if (!['all', 'undergraduate', 'graduate'].includes(level)) {
      throw new CourseError(400, 'Choose a valid course level.');
    }
    const termPath = await validateTerm(term);
    const subjects = await readParsed(`/${termPath}.xml`, parseSubjects);
    const q = query.trim().toLowerCase().replace(/\s+/g, ' ');
    const compact = q.replace(/\s+/g, '');
    const codeMatch = /^([a-z]{2,4})\s*(\d{1,5})$/i.exec(q);
    const subjectMatch = subjects.find((subject) => subject.code.toLowerCase() === q);
    const targets = codeMatch
      ? subjects.filter((subject) => subject.code === codeMatch[1].toUpperCase())
      : subjectMatch ? [subjectMatch] : subjects;
    const lists = await mapConcurrent(targets, 8, (subject) =>
      readParsed(`/${termPath}/${subject.code}.xml`, (xml) => parseCourseList(xml, subject.code)));
    const matches = lists.flat().filter((course) => {
      const number = Number(course.number);
      const levelMatches = level === 'all' || (level === 'undergraduate' ? number < 500 : number >= 500);
      const code = `${course.subject}${course.number}`.toLowerCase();
      return levelMatches && (subjectMatch || code.includes(compact) || course.title.toLowerCase().includes(q));
    });
    const courses = await mapConcurrent(matches.slice(0, MAX_RESULTS), 8, (course) =>
      getCourse(term, course.subject, course.number));
    return { courses, total: matches.length, limit: MAX_RESULTS };
  }

  return { getTerms, getCourse, search };
}

export const courseService = createCourseService();
