// ErrorMessage - the server's message and, for a 400, one line per failing field
function ErrorMessage({ error }) {
  if (!error) return null
  return (
    <div className="error">
      <p>{error.message}</p>
      {error.details?.length > 0 && (
        <ul>
          {error.details.map((d) => <li key={d}>{d}</li>)}
        </ul>
      )}
    </div>
  )
}

export default ErrorMessage
