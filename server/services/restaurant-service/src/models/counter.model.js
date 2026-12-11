import mongoose from 'mongoose';

/** Atomic sequences, e.g. { _id: 'restaurant', seq: 7 } → next ID REST008. */
const counterSchema = new mongoose.Schema({
  _id: String,
  seq: { type: Number, default: 0 },
});

export const Counter = mongoose.model('Counter', counterSchema);
