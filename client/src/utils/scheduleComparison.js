import { calculateCourseGPA } from "./gpaCalculator";

function timeToMinutes(time) {
  if (!time) return null;

  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(
    String(time).trim()
  );

  if (!match) return null;

  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const period = match[3]?.toUpperCase();

  if (period) {
    hours = hours % 12;
    if (period === "PM") hours += 12;
  }

  return hours * 60 + minutes;
}

function formatTime(minutes) {
  if (minutes === null) return "Unavailable";

  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const period = hours >= 12 ? "PM" : "AM";
  const displayHour = hours % 12 || 12;

  return `${displayHour}:${String(mins).padStart(2, "0")} ${period}`;
}

function parseCreditHours(value) {
  if (value === null || value === undefined || value === '') {
    return 0;
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }

  const match = String(value).match(/\d+(\.\d+)?/);

  return match ? Number(match[0]) : 0;
}

export function calculateScheduleMetrics(savedSchedule, gpaRows) {
  const courses = savedSchedule.courses || [];
  const schedule = savedSchedule.schedule || [];

  // Total credit hours
  const totalCredits = courses.reduce(
    (total, course) => total + parseCreditHours(course.creditHours),
    0
    );

  // Historical GPA, weighted by credit hours
    let weightedGPA = 0;
    let creditsWithGPA = 0;

    for (const course of courses) {
    const credits = parseCreditHours(course.creditHours);

    if (credits <= 0) continue;

    const result = calculateCourseGPA(
        gpaRows,
        course.subject,
        course.number
    );

    if (result) {
        weightedGPA += result.historicalGPA * credits;
        creditsWithGPA += credits;
    }
    }

    const historicalGPA =
    creditsWithGPA > 0
        ? weightedGPA / creditsWithGPA
        : null;

  // Earliest and latest class times
  const startTimes = [];
  const endTimes = [];

  for (const item of schedule) {
    for (const meeting of item.section.meetings || []) {
      const start = timeToMinutes(meeting.start);
      const end = timeToMinutes(meeting.end);

      if (start !== null) startTimes.push(start);
      if (end !== null) endTimes.push(end);
    }
  }

  const earliestStart =
    startTimes.length > 0 ? Math.min(...startTimes) : null;

  const latestEnd =
    endTimes.length > 0 ? Math.max(...endTimes) : null;

  return {
    totalCredits,
    historicalGPA,
    gpaCoverage: creditsWithGPA,
    earliestStart: formatTime(earliestStart),
    latestEnd: formatTime(latestEnd),
  };
}
