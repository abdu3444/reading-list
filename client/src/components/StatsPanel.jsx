// StatsPanel - shows GET /api/stats
function StatsPanel({ stats, error }) {
  if (error) return <p className="error">Statistics unavailable: {error}</p>
  if (!stats) return <p className="muted">Loading statistics...</p>

  return (
    <div className="stats">
      <div><span>{stats.total}</span>books</div>
      <div><span>{stats.read}</span>read</div>
      <div><span>{stats.unread}</span>unread</div>
      <div><span>{stats.averageRating ?? '–'}</span>avg rating</div>
      <div className="genres">
        {Object.entries(stats.byGenre).map(([genre, count]) => (
          <span key={genre} className="chip">{genre}: {count}</span>
        ))}
      </div>
      {stats.topTags?.length > 0 && (
        <div className="genres">
          {stats.topTags.map(({ tag, count }) => (
            <span key={tag} className="chip">#{tag}: {count}</span>
          ))}
        </div>
      )}
    </div>
  )
}

export default StatsPanel
