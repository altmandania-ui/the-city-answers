// The bar shown in edit mode (?edit=1): what to do, and save / back to the original / copy.
import { useState } from 'react'
import { builtInPaths } from '../board/layouts'

type Paths = { wide: string; narrow: string }
type Props = { paths: Paths; current: 'wide' | 'narrow'; onReset: () => void; changed: boolean }

export function EditBar({ paths, current, onReset, changed }: Props) {
  const [status, setStatus] = useState('')
  // a path equal to the one written in layouts.ts is saved as null, so the file stays clean
  const payload = () =>
    JSON.stringify({
      wide: paths.wide === builtInPaths.wide ? null : paths.wide,
      narrow: paths.narrow === builtInPaths.narrow ? null : paths.narrow,
    })

  const save = async () => {
    try {
      const res = await fetch('/__save-board-path', { method: 'POST', body: payload() })
      setStatus(res.ok ? 'נשמר. המסלול החדש הוא עכשיו המסלול של האתר.' : 'השמירה לא הצליחה.')
    } catch {
      setStatus('השמירה לא הצליחה.')
    }
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(payload())
      setStatus('הועתק. אפשר להדביק את זה בקובץ src/board/paths.json.')
    } catch {
      setStatus('ההעתקה לא הצליחה.')
    }
  }

  return (
    <div className="edit-bar" role="region" aria-label="מצב עריכה">
      <p>
        <strong>מצב עריכה. </strong>
        גררו את הריבועים הצהובים כדי להזיז את המסלול, ואת העיגולים כדי לעקם אותו. עורכים את המסלול של {current === 'wide' ? 'המחשב' : 'הטלפון'}.
      </p>
      <div className="edit-actions">
        {import.meta.env.DEV && (
          <button type="button" className="btn btn-primary" onClick={save}>
            שמירה
          </button>
        )}
        <button type="button" className="btn" onClick={onReset} disabled={!changed}>
          חזרה למסלול המקורי
        </button>
        <button type="button" className="btn" onClick={copy}>
          העתקה
        </button>
      </div>
      <p className="edit-status" aria-live="polite">
        {status}
      </p>
    </div>
  )
}
