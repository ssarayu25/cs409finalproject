import { readFileSync } from 'node:fs';

const requirements = JSON.parse(
  readFileSync(
    new URL('../data/csRequirements.json', import.meta.url),
    'utf8'
  )
);

export function getRequirements(req, res) {
  res.json(requirements);
}

export function calculateAudit(req, res) {
  const { courses = [] } = req.body;

  if (!Array.isArray(courses)) {
    return res.status(400).json({
      error: 'Courses must be an array.'
    });
  }

  const uniqueCourses = new Map();

  for (const course of courses) {
    const code = String(course.code || '')
      .trim()
      .toUpperCase()
      .replace(/\s+/g, ' ');

    const credits = Number(course.credits);

    if (!code || !Number.isFinite(credits) || credits < 0) {
      return res.status(400).json({
        error: 'Invalid course entry.'
      });
    }

    uniqueCourses.set(code, { ...course, code, credits });
  }

  const completed = [...uniqueCourses.values()].filter(
    course => course.status === 'Completed'
  );

  const completedCredits = completed.reduce(
    (sum, course) => sum + course.credits,
    0
  );

  const remainingCredits = Math.max(
    0,
    requirements.totalCredits - completedCredits
  );

  const percentage = Math.min(
    100,
    Math.round(
      completedCredits / requirements.totalCredits * 100
    )
  );

  const categories = requirements.categories.map(category => ({
    ...category,
    requirements: category.requirements.map(requirement => {
      const match = completed.find(course =>
        requirement.courses?.includes(course.code)
      );

      return {
        ...requirement,
        completed: Boolean(match),
        matchedCourse: match?.code || null
      };
    })
  }));

  res.json({
    completedCredits,
    remainingCredits,
    percentage,
    categories
  });
}