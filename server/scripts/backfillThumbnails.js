import 'dotenv/config';
import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Rental from '../models/Rental.js';
import LostFound from '../models/LostFound.js';
import { makeThumbnail } from '../utils/makeThumbnail.js';

async function backfillModel(Model, label) {
  const filter = {
    photo: { $exists: true, $nin: ['', null] },
    $or: [{ thumbnail: { $exists: false } }, { thumbnail: null }],
  };

  const docs = await Model.find(filter).select('_id photo thumbnail').lean();
  let updated = 0;

  for (const doc of docs) {
    const thumb = makeThumbnail(doc.photo);
    if (thumb !== null) {
      await Model.updateOne({ _id: doc._id }, { $set: { thumbnail: thumb } });
      updated++;
    }
  }

  console.log(`[backfill] ${label}: checked=${docs.length}, updated=${updated}`);
}

async function run() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is required');
  }
  await mongoose.connect(process.env.MONGODB_URI);
  await backfillModel(Product, 'Product');
  await backfillModel(Rental, 'Rental');
  await backfillModel(LostFound, 'LostFound');
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('[backfill] Failed:', err.message);
  process.exit(1);
});
