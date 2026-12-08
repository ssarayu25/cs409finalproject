import 'dotenv/config';
import express from 'express';
import healthRoutes from './routes/health.js';
import courseRoutes from './routes/courses.js';
import degreeRoutes from './routes/degree.js';
import scheduleRoutes from './routes/schedules.js';

import { OAuth2Client } from 'google-auth-library';
import cors from 'cors';
import axios from 'axios';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = express();

app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());
app.use('/api', healthRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/degree', degreeRoutes);
app.use('/api/schedules', scheduleRoutes);

const loginClient = new OAuth2Client(process.env.CLIENT_ID);

app.post('/api/auth/google', async (req, res) => {
  try {
    const credential = req.body.credentialsResponse?.credential;

    if (!credential) {
      return res.status(400).json({
        error: 'Missing Google credential.'
      });
    }

    if (!process.env.CLIENT_ID) {
      return res.status(503).json({
        error: 'Google authentication is not configured.'
      });
    }

    const ticket = await loginClient.verifyIdToken({
      idToken: credential,
      audience: process.env.CLIENT_ID
    });

    const payload = ticket.getPayload();

    return res.json({
      user: {
        id: payload.sub,
        name: payload.name,
        email: payload.email,
        picture: payload.picture
      }
    });
  } catch (error) {
    console.error('Google authentication failed:', error.message);

    return res.status(401).json({
      error: 'Google authentication failed.'
    });
  }
});

export default app;

if (process.env.NODE_ENV === 'production') {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const clientDist = path.resolve(__dirname, '../client/dist');

  app.use(express.static(clientDist));

  app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'Not found' });
    }

    res.sendFile(path.join(clientDist, 'index.html'));
  });
}