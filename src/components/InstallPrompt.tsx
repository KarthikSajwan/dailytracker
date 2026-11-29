import { useInstall } from '../lib/install'

/** Shows an Install button where the browser supports it, an iOS hint on iPhone, otherwise nothing. */
export function InstallPrompt() {
  const { canPrompt, showIOSHint, prompt } = useInstall()

  if (canPrompt) {
    return (
      <div className="card tight" style={{ gap: 12 }}>
        <div>
          <p className="label">Get the app</p>
          <p className="small muted" style={{ marginTop: 6, lineHeight: 1.45 }}>
            Install it on your home screen. It opens full screen and works offline.
          </p>
        </div>
        <button type="button" className="btn outline block" onClick={() => void prompt()}>
          Install app
        </button>
      </div>
    )
  }

  if (showIOSHint) {
    return (
      <div className="card tight" style={{ gap: 6 }}>
        <p className="label">Get the app</p>
        <p className="small" style={{ lineHeight: 1.5 }}>
          In <strong>Safari</strong>, tap <ShareGlyph /> <strong>Share</strong>, then <strong>Add to Home Screen</strong>.
        </p>
      </div>
    )
  }

  return null
}

const ShareGlyph = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ verticalAlign: '-2px' }}>
    <path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
  </svg>
)
