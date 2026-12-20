// handlers/stats.js - GET /api/stats for the logged-in user, computed by MongoDB on every request
import Book from '../models/Book.js';

export async function getStats(req, res) {
  const [result] = await Book.aggregate([
    { $match: { owner: req.user._id } }, // only the caller's books
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              read: { $sum: { $cond: ['$read', 1, 0] } },
              averageRating: { $avg: '$rating' }, // $avg ignores null ratings
            },
          },
        ],
        byGenre: [{ $group: { _id: '$genre', count: { $sum: 1 } } }, { $sort: { _id: 1 } }],
      },
    },
  ]);

  const t = result.totals[0] ?? { total: 0, read: 0, averageRating: null };
  res.json({
    total: t.total,
    read: t.read,
    unread: t.total - t.read,
    averageRating: t.averageRating === null ? null : Math.round(t.averageRating * 10) / 10,
    // only genres that have at least one book appear
    byGenre: Object.fromEntries(result.byGenre.map((g) => [g._id, g.count])),
  });
}
