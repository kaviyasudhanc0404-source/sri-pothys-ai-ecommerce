import { User } from "../models/User.js";
import { Product } from "../models/Product.js";
import { Order } from "../models/Order.js";

export const getDashboardData = async (req, res) => {
  try {
    const since = new Date();
    since.setMonth(since.getMonth() - 11, 1);
    since.setHours(0, 0, 0, 0);

    const [recent, orderCount, revenueAgg, monthlyAgg, customers, activeCustomers, productCount] = await Promise.all([
      Order.find().sort({ createdAt: -1 }).limit(8).populate("userId", "firstName lastName email").lean(),
      Order.countDocuments(),
      Order.aggregate([{ $match: { orderStatus: { $ne: "Cancelled" } } }, { $group: { _id: null, total: { $sum: "$total" } } }]),
      Order.aggregate([
        { $match: { orderStatus: { $ne: "Cancelled" }, createdAt: { $gte: since } } },
        { $group: { _id: { y: { $year: "$createdAt" }, m: { $month: "$createdAt" } }, revenue: { $sum: "$total" } } },
      ]),
      User.countDocuments({ role: "user" }),
      User.countDocuments({ role: "user", isActive: { $ne: false } }),
      Product.countDocuments(),
    ]);

    const monthLabels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const byMonth = new Map(monthlyAgg.map((entry) => [`${entry._id.y}-${entry._id.m}`, entry.revenue]));
    const monthlyRevenue = Array.from({ length: 12 }, (_, index) => {
      const date = new Date(since);
      date.setMonth(since.getMonth() + index);
      return {
        month: monthLabels[date.getMonth()],
        revenue: byMonth.get(`${date.getFullYear()}-${date.getMonth() + 1}`) || 0,
      };
    });

    res.json({
      stats: {
        totalRevenue: revenueAgg[0]?.total || 0,
        orders: orderCount,
        customers,
        products: productCount,
        activeCustomers,
      },
      monthlyRevenue,
      recentOrders: recent.map((order) => ({
        id: order.orderId,
        _id: order._id,
        customer: order.userId ? `${order.userId.firstName} ${order.userId.lastName}` : "Deleted user",
        amount: order.total,
        status: order.orderStatus,
        date: order.createdAt,
      })),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch dashboard data" });
  }
};

export const getUsers = async (req, res) => {
  try {
    const users = await User.find().select("-password").sort({ createdAt: -1 }).lean();
    const userIds = users.map((user) => user._id);

    const orderStats = await Order.aggregate([
      { $match: { userId: { $in: userIds } } },
      {
        $group: {
          _id: "$userId",
          ordersCount: { $sum: 1 },
          totalSpent: { $sum: "$total" },
        },
      },
    ]);

    const orderMap = new Map(orderStats.map((item) => [String(item._id), item]));

    res.json({
      users: users.map((user) => {
        const stats = orderMap.get(String(user._id));
        return {
          ...user,
          ordersCount: stats?.ordersCount || 0,
          totalSpent: stats?.totalSpent || 0,
        };
      }),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch users" });
  }
};

export const updateUserByAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    const { firstName, lastName, phone, role, isActive } = req.body;

    if (role !== undefined && !["user", "admin"].includes(role)) {
      return res.status(400).json({ error: "Invalid role" });
    }

    if (id === req.user.id && ((role && role !== "admin") || isActive === false)) {
      return res.status(400).json({ error: "You cannot remove your own admin access" });
    }

    const user = await User.findByIdAndUpdate(
      id,
      {
        ...(firstName !== undefined ? { firstName } : {}),
        ...(lastName !== undefined ? { lastName } : {}),
        ...(phone !== undefined ? { phone } : {}),
        ...(role !== undefined ? { role } : {}),
        ...(isActive !== undefined ? { isActive } : {}),
      },
      { new: true }
    ).select("-password");

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json({
      message: "User updated successfully",
      user,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to update user" });
  }
};

export const deleteUserByAdmin = async (req, res) => {
  try {
    const { id } = req.params;

    if (id === req.user.id) {
      return res.status(400).json({ error: "You cannot delete your own admin account" });
    }

    const user = await User.findByIdAndDelete(id);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    await Order.deleteMany({ userId: user._id });

    res.json({
      message: "User deleted successfully",
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to delete user" });
  }
};

export const getAnalyticsData = async (req, res) => {
  try {
    const [orders, products, users] = await Promise.all([
      Order.find().select("total orderStatus createdAt items"),
      Product.find().select("category stock reviews rating"),
      User.find().select("role isActive createdAt lastLoginAt"),
    ]);

    const paidOrders = orders.filter((order) => order.orderStatus !== "Cancelled");
    const totalRevenue = paidOrders.reduce((sum, order) => sum + (order.total || 0), 0);
    const averageOrderValue = paidOrders.length ? totalRevenue / paidOrders.length : 0;
    const totalProducts = products.length;
    const totalCustomers = users.filter((user) => user.role === "user").length;

    const orderStatusBreakdown = orders.reduce((acc, order) => {
      acc[order.orderStatus] = (acc[order.orderStatus] || 0) + 1;
      return acc;
    }, {});

    const categoryBreakdown = products.reduce((acc, product) => {
      acc[product.category] = (acc[product.category] || 0) + 1;
      return acc;
    }, {});

    const topProductsMap = new Map();
    orders.forEach((order) => {
      order.items.forEach((item) => {
        if (!item.name) return;
        const existing = topProductsMap.get(item.name) || { name: item.name, quantity: 0, revenue: 0 };
        existing.quantity += item.quantity || 0;
        existing.revenue += (item.quantity || 0) * (item.price || 0);
        topProductsMap.set(item.name, existing);
      });
    });

    const topProducts = Array.from(topProductsMap.values())
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);

    const recentUsers = users
      .filter((user) => user.role === "user")
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 5)
      .map((user) => ({
        id: user._id,
        joinedAt: user.createdAt,
        isActive: user.isActive,
        lastLoginAt: user.lastLoginAt,
      }));

    res.json({
      overview: {
        totalRevenue,
        averageOrderValue,
        totalOrders: orders.length,
        totalProducts,
        totalCustomers,
      },
      orderStatusBreakdown,
      categoryBreakdown,
      topProducts,
      recentUsers,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch analytics data" });
  }
};
