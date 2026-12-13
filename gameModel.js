import mongoose from 'mongoose';
const questionSchema = new mongoose.Schema(
  { text: String, category: String, choices: [String], correct: Number },
  { _id: false },
);
const gameSchema = new mongoose.Schema(
  {
    player: { type: String, required: true, maxlength: 30 },
    questions: [questionSchema],
    index: { type: Number, default: 0 },
    prize: { type: Number, default: 0 },
    status: { type: String, default: 'playing' },
    fiftyUsed: { type: Boolean, default: false },
    hidden: { type: [Number], default: [] },
  },
  { timestamps: true },
);
export default mongoose.model('Game', gameSchema);
