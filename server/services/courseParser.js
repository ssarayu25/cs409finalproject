import { XMLParser, XMLValidator } from 'fast-xml-parser';

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
});

export function parseXml(xml) {
  if (XMLValidator.validate(xml) !== true) throw new Error('Invalid XML from Course Explorer');
  return parser.parse(xml);
}

const list = (value) => value == null ? [] : Array.isArray(value) ? value : [value];
const text = (value) => typeof value === 'string' ? value : value?.['#text'] || '';

export function parseTerms(xml) {
  const schedule = parseXml(xml).schedule;
  if (!schedule?.calendarYears) throw new Error('Missing semester listing');
  const years = list(schedule.calendarYears.calendarYearSummary);
  return years.flatMap((year) => list(year.terms?.termDetail)
    .filter((term) => term.publicIndicator === 'Y')
    .map((term) => {
      const label = text(term.label);
      const match = /^(Winter|Spring|Summer|Fall) (\d{4})$/i.exec(label);
      return match && { value: `${match[2]}-${match[1].toLowerCase()}`, label };
    }).filter(Boolean));
}

export function parseSubjects(xml) {
  const subjects = parseXml(xml).term?.subjects;
  if (!subjects) throw new Error('Missing subject listing');
  return list(subjects.subject).map((subject) => ({
    code: subject['@_id'],
    name: text(subject),
  })).filter((subject) => /^[A-Z]{2,4}$/.test(subject.code));
}

export function parseCourseList(xml, subject) {
  const root = parseXml(xml).subject;
  if (!root) throw new Error('Missing subject');
  return list(root.courses?.course).map((course) => ({
    subject,
    number: course['@_id'],
    title: text(course),
  })).filter((course) => /^\d{1,5}$/.test(course.number));
}

function parseMeeting(meeting) {
  return {
    type: text(meeting.type),
    typeCode: meeting.type?.['@_code'] || '',
    days: text(meeting.daysOfTheWeek),
    start: text(meeting.start),
    end: text(meeting.end),
    building: text(meeting.buildingName),
    room: text(meeting.roomNumber),
    dateRange: text(meeting.meetingDateRange),
    instructors: list(meeting.instructors?.instructor).map(text).filter(Boolean),
  };
}

function parseSection(section) {
  const notes = [section.sectionText, section.sectionNotes].map(text).filter(Boolean);
  const restrictions = [
    text(section.sectionDeptRestriction),
    text(section.sectionCappArea),
    text(section.sectionApprovalCode),
    text(section.specialApproval),
    ...notes,
  ].filter(Boolean);
  return {
    crn: section['@_id'] || '',
    number: text(section.sectionNumber),
    title: text(section.sectionTitle),
    creditHours: text(section.creditHours),
    startDate: text(section.startDate),
    endDate: text(section.endDate),
    partOfTerm: text(section.partOfTerm),
    coRequest: text(section.sectionCoRequest),
    meetings: list(section.meetings?.meeting).map(parseMeeting),
    restrictions: [...new Set(restrictions)],
    status: text(section.statusCode),
  };
}

export function parseCourse(xml, subject, number) {
  const course = parseXml(xml).course;
  if (!course) throw new Error('Missing course');
  return {
    subject,
    number,
    title: text(course.label),
    description: text(course.description),
    creditHours: text(course.creditHours),
    courseInformation: text(course.courseSectionInformation),
    scheduleInformation: text(course.classScheduleInformation),
    restrictions: [text(course.sectionDeptRestriction), text(course.sectionApprovalCode)].filter(Boolean),
    sections: list(course.detailedSections?.detailedSection).map(parseSection),
  };
}
