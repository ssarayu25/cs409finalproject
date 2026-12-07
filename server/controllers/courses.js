import { CourseError, courseService } from '../services/courseService.js';

export function createCourseController(service = courseService) {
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
    terms: handle(() => service.getTerms()),
    search: handle((req) => service.search(req.query.term, req.query.q, req.query.level || 'all')),
    course: handle((req) => service.getCourse(req.query.term, req.params.subject.toUpperCase(), req.params.number)),
    sections: handle(async (req) => {
      const course = await service.getCourse(req.query.term, req.params.subject.toUpperCase(), req.params.number, true);
      return { sections: course.sections };
    }),
  };
}
