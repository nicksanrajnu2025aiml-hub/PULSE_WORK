const mongoose = require('mongoose');
const User = require('../models/User');
const Task = require('../models/Task');
const AppError = require('../utils/AppError');

async function getUsers(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.search && req.query.search.trim()) {
      const escaped = req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ name: regex }, { email: regex }];
    }

    if (req.query.role && ['member', 'admin'].includes(req.query.role)) {
      filter.role = req.query.role;
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .select('name email role createdAt updatedAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    const userIds = users.map((u) => u._id);
    const taskCounts = await Task.aggregate([
      { $match: { createdBy: { $in: userIds } } },
      { $group: { _id: '$createdBy', taskCount: { $sum: 1 } } },
    ]);
    const countMap = new Map(taskCounts.map((item) => [item._id.toString(), item.taskCount]));

    const enrichedUsers = users.map((u) => ({
      ...u,
      id: u._id.toString(),
      taskCount: countMap.get(u._id.toString()) || 0,
    }));

    return res.status(200).json({
      success: true,
      data: {
        users: enrichedUsers,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit) || 1,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getUserById(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new AppError('Invalid user ID.', 400));
    }

    const user = await User.findById(req.params.id)
      .select('name email role createdAt updatedAt')
      .lean();

    if (!user) {
      return next(new AppError('User not found.', 404));
    }

    const tasks = await Task.find({ createdBy: user._id })
      .select('title status priority dueDate createdAt')
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    const taskStats = {
      total: await Task.countDocuments({ createdBy: user._id }),
      done: await Task.countDocuments({ createdBy: user._id, status: 'Done' }),
      doing: await Task.countDocuments({ createdBy: user._id, status: 'Doing' }),
      todo: await Task.countDocuments({ createdBy: user._id, status: 'To do' }),
    };

    return res.status(200).json({
      success: true,
      data: {
        user: {
          ...user,
          id: user._id.toString(),
        },
        taskStats,
        recentTasks: tasks,
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getUsers,
  getUserById,
};
