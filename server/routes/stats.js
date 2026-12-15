// routes/stats.js - GET /api/stats, computed by MongoDB on every request
import { Router } from 'express';
import Book from '../models/Book.js';

const router = Router();

router.get('/', async (req, res) => {
  const [result] = await Book.aggregate([
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              read: { $sum: { $cond: ['$read', 1, 0] } },
              averageRating: { $avg: '$rating' }, // $avg skips null values
            },
          },
        ],
        byGenre: [{ $group: { _id: '$genre', count: { $sum: 1 } } }, { $sort: { _id: 1 } }],
        topTags: [
          { $unwind: '$tags' },
          { $group: { _id: '$tags', count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } },
          { $limit: 5 },
        ],
      },
    },
  ]);

  const t = result.totals[0] ?? { total: 0, read: 0, averageRating: null };
  res.json({
    total: t.total,
    read: t.read,
    unread: t.total - t.read,
    averageRating: t.averageRating === null ? null : Math.round(t.averageRating * 10) / 10,
    byGenre: Object.fromEntries(result.byGenre.map((g) => [g._id, g.count])),
    topTags: result.topTags.map((g) => ({ tag: g._id, count: g.count })),
  });
});

export default router;
