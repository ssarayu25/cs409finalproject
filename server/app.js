import 'dotenv/config';
import express from 'express';
import healthRoutes from './routes/health.js';
import courseRoutes from './routes/courses.js';
import degreeRoutes from './routes/degree.js';
import scheduleRoutes from './routes/schedules.js';

const {OAuth2Client,} = require('google-auth-library');
const cors = require('cors');

const app = express();

app.use(cors({ origin: 'localhost:5173', credentials: true }))
app.use(express.json());
app.use('/api', healthRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/degree', degreeRoutes);
app.use('/api/schedules', scheduleRoutes);

const loginClient = new OAuth2Client(
  process.env.CLIENT_ID,
  process.env.CLIENT_SECRET,
  'message',
);

app.post('/auth/google', async (req, res) => {
    const tokens = await axios.post("https://oauth2.googleapis.com/token", {
        'code': req.body.code,
        'client_id': CLIENT_ID,
        'client_secret': CLIENT_SECRET,
        'redirect_uri': 'postmessage',
        'grant_type': 'authorization_code'
    });
    res.json(tokens);
});

export default app;
