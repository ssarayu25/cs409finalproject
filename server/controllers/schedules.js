import { CourseError, courseService } from '../services/courseService.js';
import { generateSchedules, validateScheduleRequest } from '../services/scheduleGenerator.js';

export async function generate(req, res) {
  try {
    validateScheduleRequest(req.body);
    const details = await Promise.all(req.body.courses.map((course) =>
      courseService.getCourse(req.body.term, course.subject, course.number, true)));
    res.json(generateSchedules(req.body, details));
  } catch (error) {
    if (error instanceof CourseError) return res.status(error.status).json({ error: error.message });
    console.error('Schedule generation error:', error);
    return res.status(500).json({ error: 'Unable to generate schedules.' });
  }
}
