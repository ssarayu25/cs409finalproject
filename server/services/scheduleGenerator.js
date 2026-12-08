import { CourseError } from './courseService.js';

const DAY_NUMBERS = { U: 0, M: 1, T: 2, W: 3, R: 4, F: 5, S: 6 };
const MAX_NODES = 100000;

function timeInMinutes(value) {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(value || '');
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const period = match[3]?.toUpperCase();
  if (minute > 59 || (period ? hour < 1 || hour > 12 : hour > 23)) return null;
  if (period) hour = hour % 12 + (period === 'PM' ? 12 : 0);
  return hour * 60 + minute;
}

function dateNumber(value) {
  if (!value) return null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:Z)?$/.exec(value);
  const american = /^(\d{2})[-/](\d{2})[-/](\d{2}|\d{4})(?:Z)?$/.exec(value);
  if (!iso && !american) return null;
  const year = iso ? Number(iso[1]) : Number(american[3]) + (american[3].length === 2 ? 2000 : 0);
  const month = Number(iso ? iso[2] : american[1]);
  const day = Number(iso ? iso[3] : american[2]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return Math.floor(date.getTime() / 86400000);
}

function normalizeMeeting(meeting, section) {
  const start = timeInMinutes(meeting.start);
  const end = timeInMinutes(meeting.end);
  const days = meeting.days || '';
  let first = dateNumber(section.startDate);
  let last = dateNumber(section.endDate);
  if (meeting.dateRange) {
    const range = /^(\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|\d{4}-\d{2}-\d{2})\s*(?:-|–|to)\s*(\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|\d{4}-\d{2}-\d{2})$/i.exec(meeting.dateRange);
    if (!range) return null;
    const meetingFirst = dateNumber(range[1]);
    const meetingLast = dateNumber(range[2]);
    if (meetingFirst === null || meetingLast === null) return null;
    first = first === null ? meetingFirst : Math.max(first, meetingFirst);
    last = last === null ? meetingLast : Math.min(last, meetingLast);
  }
  if (start === null || end === null || start >= end || !days || /[^MTWRFSU]/.test(days) ||
      first === null || last === null || first > last) return null;
  return { start, end, days: [...new Set(days)], first, last };
}

function sharesDate(first, last, day) {
  if (!Number.isFinite(first) || !Number.isFinite(last)) return true;
  const weekday = new Date(first * 86400000).getUTCDay();
  return first + (DAY_NUMBERS[day] - weekday + 7) % 7 <= last;
}

export function meetingsConflict(a, b, padding = 0) {
  if (a.start >= b.end + padding || b.start >= a.end + padding) return false;
  const first = Math.max(a.first, b.first);
  const last = Math.min(a.last, b.last);
  return first <= last && a.days.some((day) => b.days.includes(day) && sharesDate(first, last, day));
}

function validateInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new CourseError(400, 'Provide scheduling preferences.');
  if (typeof input.term !== 'string' || !/^\d{4}-(winter|spring|summer|fall)$/.test(input.term)) throw new CourseError(400, 'Choose a valid semester.');
  if (!Array.isArray(input.courses) || input.courses.length < 1 || input.courses.length > 10) throw new CourseError(400, 'Choose between 1 and 10 courses.');
  const seen = new Set();
  for (const course of input.courses) {
    if (!course || typeof course.subject !== 'string' || !/^[A-Z]{2,4}$/.test(course.subject) ||
        typeof course.number !== 'string' || !/^\d{1,5}$/.test(course.number)) throw new CourseError(400, 'Invalid course.');
    const key = `${course.subject} ${course.number}`;
    if (seen.has(key)) throw new CourseError(400, `Duplicate course: ${key}.`);
    seen.add(key);
    for (const field of ['lockedCrns', 'excludedCrns']) {
      if (course[field] !== undefined && (!Array.isArray(course[field]) || course[field].length > 100 ||
          course[field].some((crn) => typeof crn !== 'string' || !/^\d{5}$/.test(crn)))) {
        throw new CourseError(400, `Invalid ${field} for ${key}.`);
      }
    }
  }
  if (!Number.isInteger(input.padding) || input.padding < 0 || input.padding > 120) throw new CourseError(400, 'Padding must be between 0 and 120 minutes.');
  if (!Array.isArray(input.breaks) || input.breaks.length > 20) throw new CourseError(400, 'Provide at most 20 breaks.');
  for (const item of input.breaks) {
    const start = timeInMinutes(item?.start);
    const end = timeInMinutes(item?.end);
    if (start === null || end === null || start >= end || typeof item.days !== 'string' ||
        !/^[MTWRFSU]+$/.test(item.days) || typeof item.label !== 'string' || item.label.length > 80) {
      throw new CourseError(400, 'Each break needs valid days, start and end times, and a label of at most 80 characters.');
    }
  }
  const offset = input.offset ?? 0;
  const limit = input.limit ?? 20;
  if (!Number.isInteger(offset) || offset < 0 || offset > 1000 || !Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw new CourseError(400, 'Invalid results page.');
  }
  return { offset, limit };
}

function groupSections(course, preferences, warnings) {
  const key = `${course.subject} ${course.number}`;
  const available = new Set(course.sections.map((section) => section.crn));
  const locked = new Set(preferences.lockedCrns || []);
  const excluded = new Set(preferences.excludedCrns || []);
  if (course.sections.some((section) => section.coRequest)) {
    warnings.push(`${key}: co-registration information is published but cannot be verified automatically. Review the section details.`);
  }
  for (const crn of [...locked, ...excluded]) {
    if (!available.has(crn)) throw new CourseError(400, `${key}: section ${crn} is not available in this semester.`);
    if (locked.has(crn) && excluded.has(crn)) throw new CourseError(400, `${key}: section ${crn} cannot be both locked and excluded.`);
  }
  const groups = new Map();
  const expectedTypes = new Set(course.sections.flatMap((section) =>
    section.meetings.map((meeting) => meeting.typeCode).filter(Boolean)));
  let uncertain = 0;
  for (const section of course.sections) {
    if (excluded.has(section.crn)) continue;
    const types = [...new Set(section.meetings.map((meeting) => meeting.typeCode).filter(Boolean))];
    const meetings = section.meetings.map((meeting) => normalizeMeeting(meeting, section));
    if (types.length !== 1 || !meetings.length || meetings.some((meeting) => meeting === null)) {
      uncertain++;
      if (locked.has(section.crn)) throw new CourseError(400, `${key}: locked section ${section.crn} has missing or uncertain meeting information.`);
      continue;
    }
    const type = types[0];
    if (!groups.has(type)) groups.set(type, []);
    groups.get(type).push({ section, meetings });
  }
  if (uncertain) warnings.push(`${key}: ${uncertain} section(s) were excluded because their meeting times, dates, or component types could not be verified.`);
  const missingTypes = [...expectedTypes].filter((type) => !groups.has(type));
  if (missingTypes.length) {
    warnings.push(`${key}: no usable sections remain for component(s) ${missingTypes.join(', ')}.`);
    return [];
  }
  if (!groups.size) return [];
  const types = [...groups.keys()].sort();
  const registration = (course.scheduleInformation || '').toLowerCase();
  if (/register for/.test(registration)) {
    const needed = [];
    if (/lecture/.test(registration) && !types.includes('LEC')) needed.push('lecture');
    if (/discussion/.test(registration) && !types.some((type) => ['DIS', 'LBD'].includes(type))) needed.push('discussion');
    if (/laborator|(?:^|\W)lab(?:\W|$)/.test(registration) && !types.some((type) => ['LAB', 'LBD'].includes(type))) needed.push('laboratory');
    if (needed.length) {
      warnings.push(`${key}: the published registration instructions require ${needed.join(', ')} but no usable matching section was found.`);
      return [];
    }
  }
  if (types.length > 1) warnings.push(`${key}: component pairings may have additional unpublished rules; verify each combination in Course Explorer before registering.`);
  for (const type of types) {
    const choices = groups.get(type).sort((a, b) => a.section.crn.localeCompare(b.section.crn));
    const lockedChoices = choices.filter((choice) => locked.has(choice.section.crn));
    if (lockedChoices.length > 1) throw new CourseError(400, `${key}: lock at most one section of each component type.`);
    if (lockedChoices.length) groups.set(type, lockedChoices);
  }
  return types.map((type) => ({ course, type, choices: groups.get(type) }));
}

function compatiblePair(a, b) {
  const notes = [...a.restrictions, ...b.restrictions].join(' ');
  if (/both having the same starting letter of the section name/i.test(notes) &&
      a.number[0] !== b.number[0]) return false;
  for (const [source, other] of [[a, b], [b, a]]) {
    for (const note of source.restrictions) {
      const match = /when registering for the\s+(\w+)\s+lecture,\s+you must also select an?\s+([A-Z0-9]+)_\s+discussion/i.exec(note);
      if (match && source.number.toUpperCase() === match[1].toUpperCase() &&
          other.meetings.some((meeting) => /DIS/i.test(meeting.typeCode)) &&
          !other.number.toUpperCase().startsWith(match[2].toUpperCase())) return false;
    }
  }
  return true;
}

export function generateSchedules(input, courses) {
  const { offset, limit } = validateInput(input);
  const warnings = [];
  const groups = courses.flatMap((course, index) => groupSections(course, input.courses[index], warnings));
  const groupedCourses = new Set(groups.map((group) => `${group.course.subject} ${group.course.number}`));
  const missing = courses.filter((course) => !groupedCourses.has(`${course.subject} ${course.number}`));
  if (missing.length) {
    return { schedules: [], total: 0, hasMore: false, limited: false, warnings: [...warnings, ...missing.map((course) => `${course.subject} ${course.number} has no usable sections.`)] };
  }
  const breaks = input.breaks.map((item) => ({
    days: [...new Set(item.days)], start: timeInMinutes(item.start), end: timeInMinutes(item.end),
    first: -Infinity, last: Infinity,
  }));
  const schedules = [];
  const selected = [];
  let found = 0;
  let nodes = 0;
  let stopped = false;
  function visit(index) {
    if (stopped) return;
    if (index === groups.length) {
      found++;
      if (found > offset && schedules.length < limit) {
        schedules.push(selected.map(({ course, section }) => ({
          subject: course.subject, number: course.number, title: course.title, section,
        })));
      }
      if (found > offset + limit) stopped = true;
      return;
    }
    const group = groups[index];
    for (const choice of group.choices) {
      if (++nodes > MAX_NODES) { stopped = true; break; }
      const overlaps = choice.meetings.some((meeting, i) =>
        breaks.some((block) => meetingsConflict(meeting, block)) ||
        choice.meetings.slice(0, i).some((other) => meetingsConflict(meeting, other, input.padding)) ||
        selected.some((item) => item.meetings.some((other) => meetingsConflict(meeting, other, input.padding))));
      if (overlaps || selected.some((item) => item.course === group.course && !compatiblePair(item.section, choice.section))) continue;
      selected.push({ course: group.course, section: choice.section, meetings: choice.meetings });
      visit(index + 1);
      selected.pop();
      if (stopped) break;
    }
  }
  visit(0);
  return { schedules, total: stopped ? null : found, hasMore: found > offset + limit, limited: stopped, warnings };
}

export function validateScheduleRequest(input) {
  validateInput(input);
}
