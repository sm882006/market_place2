import express from 'express';
import { verifyToken } from '../middleware/auth.js';
import Product from '../models/Product.js';
import Rental from '../models/Rental.js';
import Order from '../models/Order.js';
import LostFound from '../models/LostFound.js';

const router = express.Router();

// GET /api/user/activity (for Profile.jsx)
router.get('/activity', verifyToken, async (req, res, next) => {
  try {
    const userId = req.user.id || req.user._id;
    const username = req.user.username;

    const [myProducts, myRents, myOrders, pendingBuys, pendingRents, myLostFound] =
      await Promise.all([
        Product.find({
          $or: [{ sellerId: userId }, { sellerUsername: username }],
        }).sort({ createdAt: -1 }),
        Rental.find({
          $or: [{ ownerId: userId }, { ownerUsername: username }],
        }).sort({ createdAt: -1 }),
        Order.find({
          $or: [{ buyerId: userId }, { buyerUsername: username }],
        }).sort({ createdAt: -1 }),
        Product.find({
          $or: [{ pendingBuyerId: userId }, { pendingBuyerUsername: username }],
        }).sort({ createdAt: -1 }),
        Rental.find({
          $or: [{ pendingRenterId: userId }, { pendingRenterUsername: username }],
        }).sort({ createdAt: -1 }),
        LostFound.find({
          $or: [{ reporterId: userId }, { reporterUsername: username }],
        }).sort({ createdAt: -1 }),
      ]);

    const activities = [];

    // 1. Items listed to SELL
    myProducts.forEach((p) => {
      let statusLabel = 'Listed for Sale';
      if (p.status === 'sold') statusLabel = `🏷️ Sold to @${p.buyerUsername || 'buyer'}`;
      else if (p.status === 'pending') statusLabel = `⏳ Pending Request from @${p.pendingBuyerUsername}`;

      const pId = p._id.toString();
      activities.push({
        id: 'act_prod_' + pId,
        rawId: pId,
        type: 'sell_listing',
        title: p.name,
        category: p.category,
        price: p.price,
        status: p.status,
        statusLabel,
        photo: p.photo,
        date: p.createdAt,
        canDelete: p.status === 'available',
        canApprove: p.status === 'pending',
        requestId: p.requestId,
        pendingBuyerId: p.pendingBuyerId,
        pendingBuyerUsername: p.pendingBuyerUsername,
        details: p.description,
        contact: p.contact,
        deleteEndpoint: '/api/products/' + pId,
        approveEndpoint: '/api/products/' + pId + '/approve-sale',
        rejectEndpoint: '/api/products/' + pId + '/reject-sale',
      });
    });

    // 2. Items listed to RENT
    myRents.forEach((r) => {
      let statusLabel = 'Listed for Rent';
      if (r.status === 'rented') statusLabel = `🔑 Rented to @${r.renterUsername || 'student'}`;
      else if (r.status === 'pending') statusLabel = `⏳ Pending Request from @${r.pendingRenterUsername}`;

      const rId = r._id.toString();
      activities.push({
        id: 'act_rent_' + rId,
        rawId: rId,
        type: 'rent_listing',
        title: r.name,
        category: r.category,
        price: r.rentPerDay,
        priceUnit: '/day',
        status: r.status,
        statusLabel,
        photo: r.photo,
        date: r.createdAt,
        canDelete: r.status === 'available',
        canApprove: r.status === 'pending',
        requestId: r.requestId,
        pendingRenterId: r.pendingRenterId,
        pendingRenterUsername: r.pendingRenterUsername,
        details: r.description,
        contact: r.contact,
        deleteEndpoint: '/api/rents/' + rId,
        approveEndpoint: '/api/rents/' + rId + '/approve-rent',
        rejectEndpoint: '/api/rents/' + rId + '/reject-rent',
      });
    });

    // 3. Orders placed (Bought or Rented)
    myOrders.forEach((o) => {
      const oId = o._id.toString();
      activities.push({
        id: 'act_ord_' + oId,
        rawId: oId,
        type: o.orderType === 'rent' ? 'rent_order' : 'buy_order',
        title: o.title,
        category: o.itemModel || 'Marketplace Item',
        price: o.totalAmount || o.price,
        status: o.status,
        statusLabel:
          o.orderType === 'rent'
            ? `🤝 Rented from @${o.sellerUsername}`
            : `🛒 Bought from @${o.sellerUsername}`,
        photo: o.photo,
        date: o.createdAt,
        canDelete: false,
        canApprove: false,
        details: `Order #${oId.slice(-6)} • Seller: @${o.sellerUsername}`,
        contact: '',
      });
    });

    // 4. Pending buy requests sent
    pendingBuys.forEach((p) => {
      const pId = p._id.toString();
      activities.push({
        id: 'act_pending_buy_' + pId,
        rawId: pId,
        type: 'pending_buy',
        title: p.name,
        category: p.category,
        price: p.price,
        status: 'pending',
        statusLabel: `⏳ Awaiting approval from @${p.sellerUsername}`,
        photo: p.photo,
        date: p.updatedAt || p.createdAt,
        canDelete: false,
        canApprove: false,
        details: `Your purchase request is pending seller review. Seller: @${p.sellerUsername}`,
        contact: p.contact,
      });
    });

    // 5. Pending rent requests sent
    pendingRents.forEach((r) => {
      const rId = r._id.toString();
      activities.push({
        id: 'act_pending_rent_' + rId,
        rawId: rId,
        type: 'pending_rent',
        title: r.name,
        category: r.category,
        price: r.rentPerDay,
        priceUnit: '/day',
        status: 'pending',
        statusLabel: `⏳ Awaiting approval from @${r.ownerUsername}`,
        photo: r.photo,
        date: r.updatedAt || r.createdAt,
        canDelete: false,
        canApprove: false,
        details: `Your rent request is pending owner review. Owner: @${r.ownerUsername}`,
        contact: r.contact,
      });
    });

    // 6. Lost & Found items reported
    myLostFound.forEach((lf) => {
      const lfId = lf._id.toString();
      activities.push({
        id: 'act_lf_' + lfId,
        rawId: lfId,
        type: 'lost_found_report',
        title: lf.title,
        category: lf.category,
        location: lf.location,
        status: lf.status,
        statusLabel: lf.status === 'claimed' ? 'Claimed by owner' : 'Reported in Lost & Found',
        photo: lf.photo,
        date: lf.createdAt,
        canDelete: true,
        canApprove: false,
        details: `Location: ${lf.location} • Date: ${new Date(lf.date).toLocaleDateString()}`,
        contact: lf.contact,
        deleteEndpoint: '/api/lostfound/' + lfId,
      });
    });

    activities.sort((a, b) => new Date(b.date) - new Date(a.date));

    return res.json({
      count: activities.length,
      activities,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/user/seller-stats (seller dashboard metrics)
router.get('/seller-stats', verifyToken, async (req, res, next) => {
  try {
    const userId = req.user.id || req.user._id;
    const username = req.user.username;

    const [activeProducts, activeRentals, pendingProducts, pendingRentals, completedOrders] =
      await Promise.all([
        Product.countDocuments({
          $or: [{ sellerId: userId }, { sellerUsername: username }],
          status: 'available',
        }),
        Rental.countDocuments({
          $or: [{ ownerId: userId }, { ownerUsername: username }],
          status: 'available',
        }),
        Product.countDocuments({
          $or: [{ sellerId: userId }, { sellerUsername: username }],
          status: 'pending',
        }),
        Rental.countDocuments({
          $or: [{ ownerId: userId }, { ownerUsername: username }],
          status: 'pending',
        }),
        Order.find({
          $or: [{ sellerId: userId }, { sellerUsername: username }],
          status: { $in: ['completed', 'approved', 'returned'] },
        }).select('totalAmount price orderType'),
      ]);

    const totalEarnings = completedOrders.reduce(
      (sum, o) => sum + (Number(o.totalAmount) || Number(o.price) || 0),
      0
    );

    return res.json({
      activeListings: activeProducts + activeRentals,
      activeProducts,
      activeRentals,
      pendingRequests: pendingProducts + pendingRentals,
      completedOrders: completedOrders.length,
      totalEarnings,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
