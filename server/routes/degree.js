import { Router } from 'express';
import { OAuth2Client } from 'google-auth-library';
import DegreeRecord from '../models/DegreeRecord.js';

import {
  getRequirements,
  calculateAudit
} from '../controllers/degree.js';

const router = Router();
const googleClient = new OAuth2Client();

async function requireUser(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      error: 'Please sign in again.'
    });
  }

  if (!process.env.CLIENT_ID) {
    return res.status(503).json({
      error: 'Authentication is not configured.'
    });
  }

  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: token,
      audience: process.env.CLIENT_ID
    });

    req.userId = ticket.getPayload().sub;
    next();
  } catch {
    return res.status(401).json({
      error: 'Session expired. Please sign in again.'
    });
  }
}

router.get('/requirements', getRequirements);
router.post('/audit', calculateAudit);

router.get('/records', requireUser, async (req, res) => {
  try {
    const record = await DegreeRecord.findOne({
      userId: req.userId
    });

    res.json({
      courses: record?.courses || []
    });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({
      error: 'Failed to load saved courses.'
    });
  }
});

router.put('/records', requireUser, async (req, res) => {
  try {
    const { courses } = req.body;

    if (
      !Array.isArray(courses) ||
      courses.length > 300 ||
      courses.some(course =>
        !course ||
        typeof course.code !== 'string' ||
        !course.code.trim() ||
        !Number.isFinite(course.credits) ||
        course.credits < 0 ||
        course.credits > 20
      )
    ) {
      return res.status(400).json({
        error: 'Invalid courses.'
      });
    }

    await DegreeRecord.findOneAndUpdate(
      { userId: req.userId },
      { $set: { courses } },
      { upsert: true, new: true }
    );

    res.json({ courses });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({
      error: 'Failed to save courses.'
    });
  }
});

export default router;