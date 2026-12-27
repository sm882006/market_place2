import Product from '../models/Product.js';
import Rental from '../models/Rental.js';
import Order from '../models/Order.js';
import Notification from '../models/Notification.js';
import { logger } from './logger.js';

const DEFAULT_EXPIRY_DAYS = 3;
const CHECK_INTERVAL_MS = 60 * 60 * 1000; // Hourly

export const releaseExpiredPendingRequests = async () => {
  const expiryDays = Math.max(1, Number(process.env.PENDING_EXPIRY_DAYS) || DEFAULT_EXPIRY_DAYS);
  const cutoff = new Date(Date.now() - expiryDays * 24 * 60 * 60 * 1000);

  let releasedProducts = 0;
  let releasedRentals = 0;

  const expiredProducts = await Product.find({
    status: 'pending',
    updatedAt: { $lt: cutoff },
  });

  for (const product of expiredProducts) {
    const buyer = product.pendingBuyerUsername;
    const released = await Product.findOneAndUpdate(
      { _id: product._id, status: 'pending', pendingBuyerUsername: buyer },
      {
        $set: {
          status: 'available',
          pendingBuyerId: null,
          pendingBuyerUsername: null,
          requestId: null,
        },
      },
      { new: true }
    );
    if (!released) continue;
    releasedProducts++;

    await Order.updateMany(
      { itemId: product._id.toString(), orderType: 'buy', status: 'pending' },
      {
        $set: { status: 'cancelled' },
        $push: {
          statusTimeline: {
            status: 'cancelled',
            timestamp: new Date(),
            note: `Auto-expired after ${expiryDays} day(s) without seller response.`,
          },
        },
      }
    );

    if (buyer) {
      await Notification.create({
        recipient: buyer,
        sender: 'system',
        title: 'Buy Request Expired',
        message: `Your pending buy request for "${product.name}" expired after ${expiryDays} days.`,
        type: 'order_status',
        link: '/marketplace',
      });
    }
  }

  const expiredRentals = await Rental.find({
    status: 'pending',
    updatedAt: { $lt: cutoff },
  });

  for (const rental of expiredRentals) {
    const renter = rental.pendingRenterUsername;
    const released = await Rental.findOneAndUpdate(
      { _id: rental._id, status: 'pending', pendingRenterUsername: renter },
      {
        $set: {
          status: 'available',
          pendingRenterId: null,
          pendingRenterUsername: null,
          requestId: null,
        },
      },
      { new: true }
    );
    if (!released) continue;
    releasedRentals++;

    await Order.updateMany(
      { itemId: rental._id.toString(), orderType: 'rent', status: 'pending' },
      {
        $set: { status: 'cancelled' },
        $push: {
          statusTimeline: {
            status: 'cancelled',
            timestamp: new Date(),
            note: `Auto-expired after ${expiryDays} day(s) without owner response.`,
          },
        },
      }
    );

    if (renter) {
      await Notification.create({
        recipient: renter,
        sender: 'system',
        title: 'Rental Request Expired',
        message: `Your pending rental request for "${rental.name}" expired after ${expiryDays} days.`,
        type: 'order_status',
        link: '/rent',
      });
    }
  }

  if (releasedProducts || releasedRentals) {
    logger.info('expired_requests_released', { releasedProducts, releasedRentals, expiryDays });
  }

  return { releasedProducts, releasedRentals };
};

export const startExpiryJob = () => {
  const timer = setInterval(() => {
    releaseExpiredPendingRequests().catch((err) => {
      logger.error('expiry_job_failed', { error: err.message });
    });
  }, CHECK_INTERVAL_MS);

  if (typeof timer.unref === 'function') {
    timer.unref();
  }
  return timer;
};
