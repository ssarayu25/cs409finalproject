import Papa from "papaparse";

const gradePoints = {
  "A+": 4.00,
  "A": 4.00,
  "A-": 3.67,

  "B+": 3.33,
  "B": 3.00,
  "B-": 2.67,

  "C+": 2.33,
  "C": 2.00,
  "C-": 1.67,

  "D+": 1.33,
  "D": 1.00,
  "D-": 0.67,

  "F": 0.00
};


const GPA_CSV_URL =
  "https://raw.githubusercontent.com/wadefagen/datasets/main/gpa/uiuc-gpa-dataset.csv";

export async function fetchGPAData() {
  const response = await fetch(GPA_CSV_URL);

  if (!response.ok) {
    throw new Error("Failed to retrieve UIUC GPA dataset");
  }

  const csvText = await response.text();

  const parsed = Papa.parse(csvText, {
    header: true,
    skipEmptyLines: true,
    dynamicTyping: false
  });

  if (parsed.errors.length > 0) {
    console.warn("CSV parsing warnings:", parsed.errors);
  }

  return parsed.data;
}


function calculateGPAFromCounts(gradeCounts) {
  let totalGradePoints = 0;
  let totalStudents = 0;

  for (const [grade, points] of Object.entries(gradePoints)) {
    const count = Number(gradeCounts[grade] ?? 0);

    totalGradePoints += points * count;
    totalStudents += count;
  }

  if (totalStudents === 0)
    return null;

  return {
    historicalGPA: totalGradePoints / totalStudents,
    totalStudents: totalStudents
  };
}


const gradeColumns = Object.keys(gradePoints);

export function calculateCourseGPA(rows, subject, number, startYear = 2022) {
  // Find all records for this course
  const matchingRows = rows.filter(row =>
    row.Subject?.trim().toUpperCase() === subject.toUpperCase() &&
    String(row.Number).trim() === String(number) &&
    Number(row.Year) >= startYear
  );

  if (matchingRows.length === 0)
    return null;

  // Combine grade counts across all records
  const combinedCounts = {};

  for (const grade of gradeColumns)
    combinedCounts[grade] = 0;

  let validRows = 0;

  for (const row of matchingRows) {
    // Skip rows where grade distribution is missing
    const hasGradeData = gradeColumns.some(
      grade => row[grade] !== "" &&
               row[grade] != null &&
               Number.isFinite(Number(row[grade]))
    );

    if (!hasGradeData) continue;

    validRows++;

    for (const grade of gradeColumns)
      combinedCounts[grade] += Number(row[grade] || 0);
  }

  if (validRows === 0)
    return null;

  const result = calculateGPAFromCounts(combinedCounts);

  return {
    subject,
    number: String(number),
    historicalGPA: result.historicalGPA,
    totalStudents: result.totalStudents,
    recordsUsed: validRows
  };
}

function normalizeInstructorName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[.,]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .sort()
    .join(' ');
}

export function calculateSectionGPA(rows, subject, number, section, startYear = 2022) {
  // Get all instructors associated with this current section.
  const instructors = new Set(
    section.meetings
      .flatMap((meeting) => meeting.instructors || [])
      .map(normalizeInstructorName)
  );

  if (instructors.size === 0) return null;

  // Find historical records for this course and its instructor(s).
  const matchingRows = rows.filter((row) =>
    row.Subject?.trim().toUpperCase() === subject.toUpperCase() &&
    String(row.Number).trim() === String(number) &&
    Number(row.Year) >= startYear &&
    instructors.has(normalizeInstructorName(row['Primary Instructor']))
  );

  if (matchingRows.length === 0) return null;

  const grades = Object.keys(gradePoints);
  let totalPoints = 0;
  let totalStudents = 0;
  let recordsUsed = 0;

  for (const row of matchingRows) {
    // Skip incomplete grade distributions.
    const validRow = grades.every((grade) =>
      row[grade] !== '' &&
      row[grade] != null &&
      Number.isFinite(Number(row[grade])) &&
      Number(row[grade]) >= 0
    );

    if (!validRow) continue;

    recordsUsed++;

    for (const grade of grades) {
      const count = Number(row[grade]);
      totalPoints += gradePoints[grade] * count;
      totalStudents += count;
    }
  }

  if (totalStudents === 0) return null;

  return {
    historicalGPA: totalPoints / totalStudents,
    totalStudents,
    recordsUsed
  };
}