const GENRES = ['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other']

// Filters - controlled inputs; every change asks the server for a new list
function Filters({ value, authors, onChange }) {
  const set = (name) => (e) => onChange({ ...value, [name]: e.target.value })

  return (
    <div className="filters">
      <input type="search" placeholder="Search title or author" value={value.q} onChange={set('q')} />
      <select value={value.author} onChange={set('author')}>
        <option value="">All authors</option>
        {authors.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.bookCount})</option>)}
      </select>
      <input placeholder="Tag" value={value.tag} onChange={set('tag')} />
      <select value={value.genre} onChange={set('genre')}>
        <option value="">All genres</option>
        {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
      </select>
      <select value={value.read} onChange={set('read')}>
        <option value="">Read and unread</option>
        <option value="true">Read</option>
        <option value="false">Not read</option>
      </select>
      <select value={value.sort} onChange={set('sort')}>
        <option value="">Sort: added</option>
        <option value="title">Sort: title</option>
        <option value="author">Sort: author</option>
        <option value="year">Sort: year</option>
        <option value="rating">Sort: rating</option>
      </select>
      <select value={value.order} onChange={set('order')}>
        <option value="asc">Ascending</option>
        <option value="desc">Descending</option>
      </select>
    </div>
  )
}

export default Filters
