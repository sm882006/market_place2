import express from 'express';
import User from '../models/User.js';
import Product from '../models/Product.js';
import Rental from '../models/Rental.js';
import Order from '../models/Order.js';
import Report from '../models/Report.js';
import { verifyToken, requireAdmin } from '../middleware/auth.js';
import { delPrefix } from '../utils/cache.js';

const router = express.Router();

router.use(verifyToken, requireAdmin);

// GET /api/admin/stats
router.get('/stats', async (req, res) => {
  try {
    const [userCount, productCount, rentalCount, orderCount, pendingReportCount] =
      await Promise.all([
        User.countDocuments(),
        Product.countDocuments(),
        Rental.countDocuments(),
        Order.countDocuments(),
        Report.countDocuments({ status: 'pending' }),
      ]);

    const completedOrders = await Order.find({ status: 'completed' });
    const totalVolume = completedOrders.reduce((acc, o) => acc + (o.totalAmount || 0), 0);

    return res.json({
      users: userCount,
      products: productCount,
      rentals: rentalCount,
      orders: orderCount,
      pendingReports: pendingReportCount,
      totalVolume,
    });
  } catch (err) {
    console.error('[ADMIN] Error fetching stats:', err);
    return res.status(500).json({ message: 'Error fetching admin stats' });
  }
});

// GET /api/admin/analytics
router.get('/analytics', async (req, res) => {
  try {
    const fourWeeksAgo = new Date(Date.now() - 28 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      verifiedUsers,
      totalProducts,
      totalRentals,
      totalReports,
      weeklyProducts,
      weeklyRentals,
      topProductCategories,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isVerified: true }),
      Product.countDocuments(),
      Rental.countDocuments(),
      Report.countDocuments(),
      Product.aggregate([
        { $match: { createdAt: { $gte: fourWeeksAgo } } },
        {
          $group: {
            _id: { $isoWeek: '$createdAt' },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Rental.aggregate([
        { $match: { createdAt: { $gte: fourWeeksAgo } } },
        {
          $group: {
            _id: { $isoWeek: '$createdAt' },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Product.aggregate([
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 5 },
      ]),
    ]);

    const totalListings = totalProducts + totalRentals;
    const weeklyMap = new Map();
    for (const w of weeklyProducts) weeklyMap.set(w._id, (weeklyMap.get(w._id) || 0) + w.count);
    for (const w of weeklyRentals) weeklyMap.set(w._id, (weeklyMap.get(w._id) || 0) + w.count);

    const listingsPerWeek = Array.from(weeklyMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([week, count]) => ({ week, count }));

    return res.json({
      listingsPerWeek,
      topCategories: topProductCategories.map((c) => ({ category: c._id, count: c.count })),
      reportRate: totalListings > 0 ? Number((totalReports / totalListings).toFixed(4)) : 0,
      verifiedStudentRatio: totalUsers > 0 ? Number((verifiedUsers / totalUsers).toFixed(4)) : 0,
      totals: { totalUsers, verifiedUsers, totalProducts, totalRentals, totalReports },
    });
  } catch (err) {
    console.error('[ADMIN] Error fetching analytics:', err);
    return res.status(500).json({ message: 'Error fetching admin analytics' });
  }
});

// GET /api/admin/users
router.get('/users', async (req, res) => {
  try {
    const pageNum = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const [users, total] = await Promise.all([
      User.find()
        .select('-password -verificationCode')
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      User.countDocuments(),
    ]);
    res.setHeader('X-Total-Count', String(total));
    res.setHeader('X-Page', String(pageNum));
    res.setHeader('X-Limit', String(limitNum));
    return res.json(users);
  } catch (err) {
    console.error('[ADMIN] Error fetching users:', err);
    return res.status(500).json({ message: 'Error fetching users' });
  }
});

// PATCH /api/admin/users/:id/verify
router.patch('/users/:id/verify', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    user.isVerified = !user.isVerified;
    await user.save();
    return res.json({ message: `User verification updated to ${user.isVerified}`, user });
  } catch (err) {
    console.error('[ADMIN] Error updating user verification:', err);
    return res.status(500).json({ message: 'Error updating user verification' });
  }
});

// GET /api/admin/reports
router.get('/reports', async (req, res) => {
  try {
    const pageNum = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const [reports, total] = await Promise.all([
      Report.find()
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      Report.countDocuments(),
    ]);
    res.setHeader('X-Total-Count', String(total));
    res.setHeader('X-Page', String(pageNum));
    res.setHeader('X-Limit', String(limitNum));
    return res.json(reports);
  } catch (err) {
    console.error('[ADMIN] Error fetching reports:', err);
    return res.status(500).json({ message: 'Error fetching reports' });
  }
});

// PATCH /api/admin/reports/:id
router.patch('/reports/:id', async (req, res) => {
  try {
    const { status, adminNotes } = req.body;
    const report = await Report.findById(req.params.id);
    if (!report) return res.status(404).json({ message: 'Report not found' });

    if (status) report.status = status;
    if (adminNotes !== undefined) report.adminNotes = adminNotes;
    await report.save();

    return res.json({ message: 'Report updated', report });
  } catch (err) {
    console.error('[ADMIN] Error updating report:', err);
    return res.status(500).json({ message: 'Error updating report' });
  }
});

// DELETE /api/admin/items/:type/:id
router.delete('/items/:type/:id', async (req, res) => {
  try {
    const { type, id } = req.params;
    if (type === 'product') {
      await Product.findByIdAndDelete(id);
      void delPrefix('products:list:');
    } else if (type === 'rental') {
      await Rental.findByIdAndDelete(id);
      void delPrefix('rents:list:');
    } else {
      return res.status(400).json({ message: 'Invalid item type' });
    }
    return res.json({ message: `Item deleted successfully` });
  } catch (err) {
    console.error('[ADMIN] Error removing item:', err);
    return res.status(500).json({ message: 'Error deleting item' });
  }
});

export default router;
