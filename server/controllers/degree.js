
import { readFileSync } from 'node:fs';

const requirements = JSON.parse(
  readFileSync(
    new URL('../data/csRequirements.json', import.meta.url),
    'utf8'
  )
);

const manualRequirements = new Set(
  requirements.categories.flatMap(category =>
    category.requirements
      .filter(requirement => requirement.manual)
      .map(requirement => requirement.id)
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
    if (!course || typeof course !== 'object') {
      return res.status(400).json({
        error: 'Invalid course entry.'
      });
    }

    const code = String(course.code || '')
      .trim()
      .toUpperCase()
      .replace(/\s+/g, ' ')
      .replace(/^([A-Z]+)(\d)/, '$1 $2');

    const credits = Number(course.credits);

    if (
      !code ||
      !Number.isFinite(credits) ||
      credits < 0 ||
      credits > 20
    ) {
      return res.status(400).json({
        error: 'Invalid course entry.'
      });
    }

    const fulfills = Array.isArray(course.fulfills)
      ? [...new Set(course.fulfills)].filter(id =>
          manualRequirements.has(id)
        )
      : [];

    uniqueCourses.set(code, {
      ...course,
      code,
      credits,
      fulfills
    });
  }

  // Exclude failed, withdrawn, incomplete and in-progress courses.
  const completed = [...uniqueCourses.values()].filter(course => {
    const grade = String(course.grade || '')
      .trim()
      .toUpperCase();

    return course.status === 'Completed' &&
      !['F', 'F+', 'F-', 'NC', 'W', 'I', 'U', 'NP'].includes(grade);
  });

  // Each course contributes to overall credits only once.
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

  const categories = requirements.categories.map(category => {
    const evaluatedRequirements = category.requirements.map(
      requirement => {
        const matchedCourses = completed.filter(course => {
          if (requirement.manual) {
            return course.fulfills.includes(requirement.id);
          }

          return requirement.courses?.includes(course.code);
        });

        const earnedCredits = matchedCourses.reduce(
          (sum, course) => sum + course.credits,
          0
        );

        const requiredCredits = requirement.credits || 0;
        const requiredCourses = requirement.minimumCourses || 1;

        const creditRequirementMet =
          earnedCredits >= requiredCredits;

        const courseRequirementMet =
          matchedCourses.length >= requiredCourses;

        const isCompleted = requirement.manual
          ? creditRequirementMet && courseRequirementMet
          : matchedCourses.length > 0;

        return {
          ...requirement,
          completed: isCompleted,
          earnedCredits,
          requiredCredits,
          remainingCredits: Math.max(
            0,
            requiredCredits - earnedCredits
          ),
          matchedCourse: matchedCourses[0]?.code || null,
          matchedCourses: matchedCourses.map(course => course.code),
          manualVerification: Boolean(requirement.manual)
        };
      }
    );

    const categoryCourses = completed.filter(course =>
      evaluatedRequirements.some(requirement =>
        requirement.matchedCourses.includes(course.code)
      )
    );

    const earnedCredits = categoryCourses.reduce(
      (sum, course) => sum + course.credits,
      0
    );

    const completedCount = evaluatedRequirements.filter(
      requirement => requirement.completed
    ).length;

    const totalCount = evaluatedRequirements.length;

    const creditsMet = !category.minimumCredits ||
      earnedCredits >= category.minimumCredits;

    const coursesMet = !category.minimumCourses ||
      categoryCourses.length >= category.minimumCourses;

    const categoryCompleted =
      totalCount > 0 &&
      completedCount === totalCount &&
      creditsMet &&
      coursesMet;

    let categoryPercentage = totalCount
      ? Math.round(completedCount / totalCount * 100)
      : 0;

    if (category.minimumCredits) {
      categoryPercentage = Math.min(
        categoryPercentage,
        Math.round(
          earnedCredits / category.minimumCredits * 100
        )
      );
    }

    if (category.minimumCourses) {
      categoryPercentage = Math.min(
        categoryPercentage,
        Math.round(
          categoryCourses.length / category.minimumCourses * 100
        )
      );
    }

    return {
      ...category,
      requirements: evaluatedRequirements,
      completedCount,
      totalCount,
      earnedCredits,
      completedCourses: categoryCourses.length,
      completed: categoryCompleted,
      percentage: Math.min(100, categoryPercentage)
    };
  });

  res.json({
    completedCredits,
    remainingCredits,
    percentage,
    categories
  });
}
