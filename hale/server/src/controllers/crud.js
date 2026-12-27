import { notFound } from "../lib/httpError.js";

/**
 * Builds list / get / create / update / remove handlers for a model whose
 * documents belong to a user (they have a `user` field).
 *
 * Every query includes { user: req.user._id }, so a user can never read or
 * change someone else's data, even by guessing an id (prevents "IDOR" bugs).
 *
 * Options:
 *  - sort:       default sort for lists
 *  - listFilter: (query) => extra filter for lists, e.g. a date range
 *  - prepare:    async (data, req, existingDoc) => data, to compute fields
 *  - afterWrite: async (req, doc) => void, runs after create/update/delete
 */
export function ownedCrud(Model, { sort = { createdAt: -1 }, listFilter = () => ({}), maxList = 500, prepare, afterWrite } = {}) {
  const owner = (req) => ({ user: req.user._id });
  const findOwned = async (req) => {
    const doc = await Model.findOne({ _id: req.valid.params.id, ...owner(req) });
    if (!doc) throw notFound(`${Model.modelName} not found.`);
    return doc;
  };

  return {
    async list(req, res) {
      const query = req.valid?.query || {};
      const limit = Math.min(query.limit || maxList, maxList);
      const docs = await Model.find({ ...listFilter(query), ...owner(req) }).sort(sort).limit(limit);
      res.json(docs);
    },

    async get(req, res) {
      res.json(await findOwned(req));
    },

    async create(req, res) {
      let data = { ...req.valid.body };
      if (prepare) data = await prepare(data, req, null);
      const doc = await Model.create({ ...data, user: req.user._id });
      if (afterWrite) await afterWrite(req, doc);
      res.status(201).json(doc);
    },

    async update(req, res) {
      const doc = await findOwned(req);
      let data = { ...req.valid.body };
      if (prepare) data = await prepare(data, req, doc);
      // null means "clear this optional field"
      for (const [key, value] of Object.entries(data)) doc.set(key, value === null ? undefined : value);
      await doc.save(); // save() runs all schema validators
      if (afterWrite) await afterWrite(req, doc);
      res.json(doc);
    },

    async remove(req, res) {
      const doc = await Model.findOneAndDelete({ _id: req.valid.params.id, ...owner(req) });
      if (!doc) throw notFound(`${Model.modelName} not found.`);
      if (afterWrite) await afterWrite(req, doc);
      res.status(204).end();
    },
  };
}

/** Date-range filter on the `day` field from ?from=&to= query values. */
export function dayRange({ from, to, day } = {}) {
  if (day) return { day };
  const range = {};
  if (from) range.$gte = from;
  if (to) range.$lte = to;
  return Object.keys(range).length ? { day: range } : {};
}
