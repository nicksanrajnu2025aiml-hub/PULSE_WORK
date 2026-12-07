const mongoose = require('mongoose');
const Task = require('../models/Task');
const { STATUS_VALUES, PRIORITY_VALUES } = require('../models/Task');
const AppError = require('../utils/AppError');
const { safeDeleteFile } = require('../utils/fileCleanup');

function parseDueDate(value) {
  if (value === undefined || value === null || value === '') return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      throw new AppError('Invalid due date format.', 400);
    }
    return value;
  }
  const str = String(value).trim();
  const ddmmyyyy = /^(\d{2})-(\d{2})-(\d{4})$/.exec(str);
  if (ddmmyyyy) {
    const [, dd, mm, yyyy] = ddmmyyyy;
    const date = new Date(Date.UTC(Number(yyyy), Number(mm) - 1, Number(dd)));
    if (
      date.getUTCFullYear() !== Number(yyyy) ||
      date.getUTCMonth() !== Number(mm) - 1 ||
      date.getUTCDate() !== Number(dd)
    ) {
      throw new AppError('Invalid due date.', 400);
    }
    return date;
  }

  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppError('Invalid due date format.', 400);
  }
  return parsed;
}

function assertValidObjectId(id, label = 'task ID') {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`Invalid ${label}.`, 400);
  }
}

function assertTaskOwnership(task, user) {
  const ownerId = task.createdBy?._id ? task.createdBy._id.toString() : task.createdBy.toString();
  if (user.role !== 'admin' && ownerId !== user._id.toString()) {
    throw new AppError('Access denied. You do not have permission to access this task.', 403);
  }
}

async function verifyTaskOwnershipMiddleware(req, res, next) {
  try {
    assertValidObjectId(req.params.id, 'task ID');
    const task = await Task.findById(req.params.id);
    if (!task) {
      return next(new AppError('Task not found.', 404));
    }
    assertTaskOwnership(task, req.user);
    req.task = task;
    return next();
  } catch (err) {
    return next(err);
  }
}

function buildScopeFilter(req) {
  if (req.user.role === 'admin' && req.query.scope === 'all') {
    return {};
  }
  return { createdBy: req.user._id };
}

async function getTasks(req, res, next) {
  try {
    const baseScope = buildScopeFilter(req);
    const filter = { ...baseScope };

    if (req.query.status && req.query.status !== 'All') {
      if (!STATUS_VALUES.includes(req.query.status)) {
        return next(new AppError('Invalid status filter.', 400));
      }
      filter.status = req.query.status;
    }

    if (req.query.priority && req.query.priority !== 'All') {
      if (!PRIORITY_VALUES.includes(req.query.priority)) {
        return next(new AppError('Invalid priority filter.', 400));
      }
      filter.priority = req.query.priority;
    }

    if (req.query.search && req.query.search.trim()) {
      const escaped = req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ title: regex }, { description: regex }];
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));
    const skip = (page - 1) * limit;

    const [tasks, totalFiltered, allScopedTasks] = await Promise.all([
      Task.find(filter)
        .populate('createdBy', 'name email role')
        .populate('assignedTo', 'name email role')
        .populate('activity.performedBy', 'name email role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Task.countDocuments(filter),
      Task.find(baseScope)
        .select('title status priority activity createdAt updatedAt')
        .populate('activity.performedBy', 'name email')
        .lean(),
    ]);

    const stats = {
      total: allScopedTasks.length,
      todo: 0,
      doing: 0,
      done: 0,
      highPriority: 0,
    };

    const activityEvents = [];

    for (const t of allScopedTasks) {
      if (t.status === 'To do') stats.todo += 1;
      else if (t.status === 'Doing') stats.doing += 1;
      else if (t.status === 'Done') stats.done += 1;
      if (t.priority === 'High' || t.priority === 'Urgent') stats.highPriority += 1;

      for (const act of t.activity || []) {
        activityEvents.push({
          _id: act._id,
          taskId: t._id,
          taskTitle: t.title,
          action: act.action,
          message: act.message,
          field: act.field,
          fromValue: act.fromValue,
          toValue: act.toValue,
          performedBy: act.performedBy,
          timestamp: act.timestamp,
        });
      }
    }

    activityEvents.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    return res.status(200).json({
      success: true,
      data: {
        tasks,
        stats,
        recentActivity: activityEvents.slice(0, 25),
        pagination: {
          page,
          limit,
          total: totalFiltered,
          pages: Math.ceil(totalFiltered / limit) || 1,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function createTask(req, res, next) {
  try {
    const { title, description, status, priority, dueDate } = req.body;

    const trimmedTitle = typeof title === 'string' ? title.trim() : '';
    if (trimmedTitle.length < 3 || trimmedTitle.length > 120) {
      return next(new AppError('Title must be 3-120 characters', 400));
    }

    if (status !== undefined && !STATUS_VALUES.includes(status)) {
      return next(new AppError('Status must be To do, Doing, or Done.', 400));
    }

    if (priority !== undefined && !PRIORITY_VALUES.includes(priority)) {
      return next(new AppError('Priority must be Low, Medium, High, or Urgent.', 400));
    }

    const parsedDueDate = parseDueDate(dueDate);

    const task = await Task.create({
      title: trimmedTitle,
      description: typeof description === 'string' ? description.trim() : '',
      status: status || 'To do',
      priority: priority || 'Medium',
      dueDate: parsedDueDate,
      createdBy: req.user._id,
      assignedTo: req.user._id,
      activity: [
        {
          action: 'created',
          message: `Created task "${trimmedTitle}"`,
          performedBy: req.user._id,
          timestamp: new Date(),
        },
      ],
    });

    await task.populate([
      { path: 'createdBy', select: 'name email role' },
      { path: 'assignedTo', select: 'name email role' },
      { path: 'activity.performedBy', select: 'name email role' },
    ]);

    return res.status(201).json({
      success: true,
      message: 'Task created successfully.',
      data: { task },
    });
  } catch (err) {
    return next(err);
  }
}

async function getTaskById(req, res, next) {
  try {
    assertValidObjectId(req.params.id, 'task ID');
    const task = await Task.findById(req.params.id)
      .populate('createdBy', 'name email role')
      .populate('assignedTo', 'name email role')
      .populate('activity.performedBy', 'name email role');

    if (!task) {
      return next(new AppError('Task not found.', 404));
    }

    assertTaskOwnership(task, req.user);

    return res.status(200).json({
      success: true,
      data: { task },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateTask(req, res, next) {
  try {
    assertValidObjectId(req.params.id, 'task ID');
    const task = await Task.findById(req.params.id);
    if (!task) {
      return next(new AppError('Task not found.', 404));
    }

    assertTaskOwnership(task, req.user);

    const { title, description, status, priority, dueDate } = req.body;
    const now = new Date();
    const newActivities = [];

    if (title !== undefined) {
      const trimmedTitle = typeof title === 'string' ? title.trim() : '';
      if (trimmedTitle.length < 3 || trimmedTitle.length > 120) {
        return next(new AppError('Title must be 3-120 characters', 400));
      }
      if (trimmedTitle !== task.title) {
        newActivities.push({
          action: 'updated',
          message: `Renamed task from "${task.title}" to "${trimmedTitle}"`,
          field: 'title',
          fromValue: task.title,
          toValue: trimmedTitle,
          performedBy: req.user._id,
          timestamp: now,
        });
        task.title = trimmedTitle;
      }
    }

    if (description !== undefined) {
      const nextDesc = typeof description === 'string' ? description.trim() : '';
      if (nextDesc !== task.description) {
        newActivities.push({
          action: 'updated',
          message: 'Updated task description',
          field: 'description',
          performedBy: req.user._id,
          timestamp: now,
        });
        task.description = nextDesc;
      }
    }

    if (status !== undefined) {
      if (!STATUS_VALUES.includes(status)) {
        return next(new AppError('Status must be To do, Doing, or Done.', 400));
      }
      if (status !== task.status) {
        newActivities.push({
          action: 'status_changed',
          message: `Changed status from "${task.status}" to "${status}"`,
          field: 'status',
          fromValue: task.status,
          toValue: status,
          performedBy: req.user._id,
          timestamp: now,
        });
        task.status = status;
      }
    }

    if (priority !== undefined) {
      if (!PRIORITY_VALUES.includes(priority)) {
        return next(new AppError('Priority must be Low, Medium, High, or Urgent.', 400));
      }
      if (priority !== task.priority) {
        newActivities.push({
          action: 'priority_changed',
          message: `Changed priority from "${task.priority}" to "${priority}"`,
          field: 'priority',
          fromValue: task.priority,
          toValue: priority,
          performedBy: req.user._id,
          timestamp: now,
        });
        task.priority = priority;
      }
    }

    if (dueDate !== undefined) {
      const parsedDueDate = parseDueDate(dueDate);
      const prevTime = task.dueDate ? new Date(task.dueDate).getTime() : null;
      const nextTime = parsedDueDate ? parsedDueDate.getTime() : null;
      if (prevTime !== nextTime) {
        newActivities.push({
          action: 'updated',
          message: parsedDueDate ? 'Updated due date' : 'Cleared due date',
          field: 'dueDate',
          performedBy: req.user._id,
          timestamp: now,
        });
        task.dueDate = parsedDueDate;
      }
    }

    if (newActivities.length > 0) {
      task.activity.push(...newActivities);
    }

    await task.save();
    await task.populate([
      { path: 'createdBy', select: 'name email role' },
      { path: 'assignedTo', select: 'name email role' },
      { path: 'activity.performedBy', select: 'name email role' },
    ]);

    return res.status(200).json({
      success: true,
      message: 'Task updated successfully.',
      data: { task },
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteTask(req, res, next) {
  try {
    assertValidObjectId(req.params.id, 'task ID');
    const task = await Task.findById(req.params.id);
    if (!task) {
      return next(new AppError('Task not found.', 404));
    }

    assertTaskOwnership(task, req.user);

    const fileDeletions = [
      ...(task.attachments || []).map((a) => safeDeleteFile(a.path)),
      ...(task.documents || []).map((d) => safeDeleteFile(d.path)),
    ];
    await Promise.allSettled(fileDeletions);

    await task.deleteOne();

    return res.status(200).json({
      success: true,
      message: 'Task and associated files deleted successfully.',
    });
  } catch (err) {
    return next(err);
  }
}

function formatDayKey(dateVal) {
  const d = new Date(dateVal);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

async function getAnalytics(req, res, next) {
  try {
    const scope = buildScopeFilter(req);
    const tasks = await Task.find(scope)
      .select('title status priority dueDate createdAt updatedAt activity')
      .lean();

    const totalTasks = tasks.length;
    let completedTasks = 0;
    let pendingTasks = 0;
    let inProgressTasks = 0;
    let highPriorityTasks = 0;

    const statusCounts = { 'To do': 0, Doing: 0, Done: 0 };
    const priorityCounts = { Low: 0, Medium: 0, High: 0, Urgent: 0 };
    const activityByDayMap = new Map();

    for (const task of tasks) {
      statusCounts[task.status] = (statusCounts[task.status] || 0) + 1;
      priorityCounts[task.priority] = (priorityCounts[task.priority] || 0) + 1;

      if (task.status === 'Done') completedTasks += 1;
      else if (task.status === 'To do') pendingTasks += 1;
      else if (task.status === 'Doing') inProgressTasks += 1;

      if (task.priority === 'High' || task.priority === 'Urgent') {
        highPriorityTasks += 1;
      }

      const createdKey = formatDayKey(task.createdAt);
      if (!activityByDayMap.has(createdKey)) {
        activityByDayMap.set(createdKey, {
          date: createdKey,
          sortTime: new Date(task.createdAt).setHours(0, 0, 0, 0),
          tasksCreated: 0,
          events: 0,
        });
      }
      activityByDayMap.get(createdKey).tasksCreated += 1;

      for (const act of task.activity || []) {
        const actKey = formatDayKey(act.timestamp || task.createdAt);
        if (!activityByDayMap.has(actKey)) {
          activityByDayMap.set(actKey, {
            date: actKey,
            sortTime: new Date(act.timestamp || task.createdAt).setHours(0, 0, 0, 0),
            tasksCreated: 0,
            events: 0,
          });
        }
        activityByDayMap.get(actKey).events += 1;
      }
    }

    const completionPercentage =
      totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const statusDistribution = STATUS_VALUES.map((label) => ({
      label,
      count: statusCounts[label] || 0,
      percentage: totalTasks > 0 ? Math.round(((statusCounts[label] || 0) / totalTasks) * 100) : 0,
    }));

    const priorityDistribution = PRIORITY_VALUES.map((label) => ({
      label,
      count: priorityCounts[label] || 0,
      percentage:
        totalTasks > 0 ? Math.round(((priorityCounts[label] || 0) / totalTasks) * 100) : 0,
    }));

    const activityOverTime = Array.from(activityByDayMap.values())
      .sort((a, b) => a.sortTime - b.sortTime)
      .slice(-14)
      .map(({ date, tasksCreated, events }) => ({ date, tasksCreated, events }));

    return res.status(200).json({
      success: true,
      data: {
        summary: {
          totalTasks,
          completedTasks,
          pendingTasks,
          inProgressTasks,
          highPriorityTasks,
          completionPercentage,
        },
        statusDistribution,
        priorityDistribution,
        activityOverTime,
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getTasks,
  createTask,
  getTaskById,
  updateTask,
  deleteTask,
  getAnalytics,
  verifyTaskOwnershipMiddleware,
  assertValidObjectId,
  assertTaskOwnership,
};
