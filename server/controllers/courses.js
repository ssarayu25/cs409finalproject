import { CourseError, createCourseService } from '../services/courseService.js';

const service = createCourseService();

export function createCourseController(courseService = service) {
  const handle = (action) => async (req, res) => {
    try {
      res.json(await action(req));
    } catch (error) {
      if (error instanceof CourseError) return res.status(error.status).json({ error: error.message });
      console.error('Course API error:', error);
      return res.status(500).json({ error: 'Unable to process the course request.' });
    }
  };

  return {
    terms: handle(() => courseService.getTerms()),
    search: handle((req) => courseService.search(req.query.term, req.query.q, req.query.level || 'all')),
    course: handle((req) => courseService.getCourse(req.query.term, req.params.subject.toUpperCase(), req.params.number)),
    sections: handle(async (req) => {
      const course = await courseService.getCourse(req.query.term, req.params.subject.toUpperCase(), req.params.number, true);
      return { sections: course.sections };
    }),
  };
}
