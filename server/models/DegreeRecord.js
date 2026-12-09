import mongoose from 'mongoose';

const degreeRecordSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true,
    unique: true
  },
  courses: {
    type: [mongoose.Schema.Types.Mixed],
    default: []
  }
}, {
  timestamps: true
});

export default mongoose.model('DegreeRecord', degreeRecordSchema);