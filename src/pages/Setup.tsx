export function Setup() {
  return (
    <div className="auth">
      <img className="logo" src="./icons/icon-192.png" alt="" />
      <h1 className="title">Almost there</h1>
      <p className="lead">This build has no Supabase connection configured.</p>
      <div className="card">
        <p>Create <code>.env.local</code> in the project root with:</p>
        <pre className="small" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
{`VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=your-key`}
        </pre>
        <p className="muted small">For GitHub Pages, add the same two values as repository secrets. See README.md.</p>
      </div>
    </div>
  )
}
