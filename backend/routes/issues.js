import { Router } from 'express';
import Issue, { priorities, statuses } from '../models/Issue.js';
import User from '../models/User.js';
import { auth, wrap, fail } from '../middleware/auth.js';

const router = Router();
const OBJECT_ID_RE = /^[a-fA-F0-9]{24}$/;

router.use(auth);

const isValidObjectId = (id) => typeof id === 'string' && OBJECT_ID_RE.test(id);
const populateIssue = (query) => query.populate('reportedBy assignedTo', 'name');
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function validateIssueFields(body, { isCreate = false, currentAssignedTo = null } = {}) {
  const { title, description, priority, status, assignedTo } = body || {};

  const cleanTitle = typeof title === 'string' ? title.trim() : '';
  const cleanDescription = typeof description === 'string' ? description.trim() : '';
  const resolvedPriority = isCreate && priority === undefined ? 'Medium' : priority;
  const resolvedStatus = isCreate && status === undefined ? 'Open' : status;

  if (
    !cleanTitle ||
    cleanTitle.length > 120 ||
    !cleanDescription ||
    cleanDescription.length > 4000 ||
    !priorities.includes(resolvedPriority) ||
    !statuses.includes(resolvedStatus)
  ) {
    throw fail(400, 'Invalid issue fields');
  }

  let resolvedAssignee;
  if (assignedTo === undefined) {
    resolvedAssignee = isCreate ? null : currentAssignedTo;
  } else if (assignedTo === null || assignedTo === '') {
    resolvedAssignee = null;
  } else {
    if (!isValidObjectId(assignedTo) || !(await User.exists({ _id: assignedTo }))) {
      throw fail(400, 'Invalid assignee');
    }
    resolvedAssignee = assignedTo;
  }

  return {
    title: cleanTitle,
    description: cleanDescription,
    priority: resolvedPriority,
    status: resolvedStatus,
    assignedTo: resolvedAssignee
  };
}

router.get(
  '/stats',
  wrap(async (req, res) => {
    const rows = await Issue.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);

    const stats = Object.fromEntries(statuses.map((s) => [s, 0]));
    let total = 0;

    for (const row of rows) {
      if (Object.prototype.hasOwnProperty.call(stats, row._id)) {
        stats[row._id] = row.count;
      }
      total += row.count;
    }

    res.json({ ...stats, total });
  })
);

router.get(
  '/',
  wrap(async (req, res) => {
    const filter = {};

    for (const [key, allowed] of [
      ['status', statuses],
      ['priority', priorities]
    ]) {
      const value = req.query[key];
      if (value) {
        if (typeof value !== 'string') {
          throw fail(400, 'Invalid filter');
        }
        const match = allowed.find(
          (item) => item.toLowerCase() === value.trim().toLowerCase()
        );
        if (!match) {
          throw fail(400, 'Invalid filter');
        }
        filter[key] = match;
      }
    }

    if (req.query.assignedTo !== undefined && req.query.assignedTo !== '') {
      const assigneeParam = req.query.assignedTo;
      if (assigneeParam === 'me') {
        filter.assignedTo = req.user._id;
      } else if (assigneeParam === 'unassigned') {
        filter.assignedTo = null;
      } else if (isValidObjectId(assigneeParam)) {
        filter.assignedTo = assigneeParam;
      } else {
        throw fail(400, 'Invalid assignee filter');
      }
    }

    if (req.query.search !== undefined) {
      if (typeof req.query.search !== 'string' || req.query.search.length > 120) {
        throw fail(400, 'Invalid search');
      }
      const cleanSearch = req.query.search.trim();
      if (cleanSearch) {
        const text = {
          $regex: escapeRegex(cleanSearch),
          $options: 'i'
        };
        filter.$or = [{ title: text }, { description: text }];
      }
    }

    if (Object.keys(filter).length > 1 && filter.$or) {
      const { $or, ...rest } = filter;
      Object.keys(filter).forEach((key) => delete filter[key]);
      filter.$and = [{ ...rest }, { $or }];
    }

    const pageParam = req.query.page;
    const limitParam = req.query.limit;
    let page = 1;
    let limit = 500;

    if (pageParam !== undefined) {
      page = Number(pageParam);
      if (!Number.isInteger(page) || page < 1) {
        throw fail(400, 'Invalid page');
      }
    }

    if (limitParam !== undefined) {
      limit = Number(limitParam);
      if (!Number.isInteger(limit) || limit < 1) {
        throw fail(400, 'Invalid limit');
      }
      limit = Math.min(limit, 500);
    }

    let query = populateIssue(Issue.find(filter).sort({ createdAt: -1 }));
    if (pageParam !== undefined || limitParam !== undefined) {
      query = query.skip((page - 1) * limit).limit(limit);
    } else {
      query = query.limit(500);
    }

    const issues = await query;
    res.json(issues);
  })
);

router.post(
  '/',
  wrap(async (req, res) => {
    const data = await validateIssueFields(req.body, { isCreate: true });
    const issue = await Issue.create({
      ...data,
      reportedBy: req.user._id
    });

    const populated = await populateIssue(Issue.findById(issue._id));
    res.status(201).json(populated);
  })
);

router.param('id', (req, res, next, id) => {
  if (!isValidObjectId(id)) {
    return next(fail(400, 'Invalid issue ID'));
  }
  return next();
});

router.get(
  '/:id',
  wrap(async (req, res) => {
    const issue = await populateIssue(Issue.findById(req.params.id));
    if (!issue) {
      throw fail(404, 'Issue not found');
    }
    res.json(issue);
  })
);

router.put(
  '/:id',
  wrap(async (req, res) => {
    const issue = await Issue.findById(req.params.id);
    if (!issue) {
      throw fail(404, 'Issue not found');
    }

    const isReporter = issue.reportedBy.equals(req.user._id);
    const isAssignee = Boolean(issue.assignedTo?.equals(req.user._id));

    if (!isReporter && !isAssignee) {
      throw fail(403, 'Only reporter or assignee may edit');
    }

    const body = { ...(req.body || {}) };
    delete body.reportedBy;

    const data = await validateIssueFields(body, {
      isCreate: false,
      currentAssignedTo: issue.assignedTo ? String(issue.assignedTo) : null
    });

    const currentAssignee = issue.assignedTo ? String(issue.assignedTo) : null;
    const nextAssignee = data.assignedTo ? String(data.assignedTo) : null;

    if (!isReporter && nextAssignee !== currentAssignee) {
      throw fail(403, 'Only reporter may reassign');
    }

    Object.assign(issue, data);
    await issue.save();

    const populated = await populateIssue(Issue.findById(issue._id));
    res.json(populated);
  })
);

router.delete(
  '/:id',
  wrap(async (req, res) => {
    const issue = await Issue.findById(req.params.id);
    if (!issue) {
      throw fail(404, 'Issue not found');
    }

    if (!issue.reportedBy.equals(req.user._id)) {
      throw fail(403, 'Only reporter may delete');
    }

    await issue.deleteOne();
    res.status(204).end();
  })
);

export default router;
