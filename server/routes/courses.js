import { Router } from 'express';
import { createCourseController } from '../controllers/courses.js';

const router = Router();
const controller = createCourseController();

router.get('/terms', controller.terms);
router.get('/', controller.search);
router.get('/:subject/:number/sections', controller.sections);
router.get('/:subject/:number', controller.course);

export default router;
