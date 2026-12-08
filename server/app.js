import express from 'express';
import healthRoutes from './routes/health.js';
import courseRoutes from './routes/courses.js';
import degreeRoutes from './routes/degree.js';
import scheduleRoutes from './routes/schedules.js';

const app = express();

app.use(express.json());
app.use('/api', healthRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/degree', degreeRoutes);
app.use('/api/schedules', scheduleRoutes);

export default app;
