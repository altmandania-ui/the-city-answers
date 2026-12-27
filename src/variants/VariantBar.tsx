// The bar over a map that is being analysed: the variants as tabs, a step back and forward, starting again, and saving.
import { useState } from 'react'
import { useVariants } from './variants'
import './variants.css'

const Arrow = ({ to }: { to: 'back' | 'forward' }) => (
  <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path transform={to === 'back' ? undefined : 'matrix(-1 0 0 1 20 0)'} d="M12,4 L17,8.500 L12,13 M17,8.500 H8 C2,8.500 2,16.500 8,16.500 H11" fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" /></svg>
)

export function VariantBar({ at, ...rest }: { at: string } & Omit<Parameters<typeof useVariants>[0], 'key'>) {
  const v = useVariants({ key: at, ...rest })
  const [adding, setAdding] = useState(false)
  const [naming, setNaming] = useState(false)
  const [said, setSaid] = useState<'reset' | 'saved' | null>(null)
  const add = (from: 'copy' | 'blank') => (setAdding(false), setNaming(false), setSaid(null), v.add(from))
  return (
    <section className="vb" aria-label="הגרסאות של המפה">
      <div className="vb-tabs">
        {v.book.list.map((x) => {
          const on = x.id === v.now.id
          return (
            <div key={x.id} className={`vb-tab${on ? ' is-on' : ''}`}>
              {on && naming ? (
                <form onSubmit={(e) => (e.preventDefault(), v.rename(x.id, e.currentTarget.querySelector('input')!.value), setNaming(false))}>
                  <input autoFocus aria-label="שם הגרסה" maxLength={40} defaultValue={x.name} onFocus={(e) => e.currentTarget.select()} onBlur={(e) => (v.rename(x.id, e.currentTarget.value), setNaming(false))}
                    onKeyDown={(e) => { if (e.key === 'Escape') { e.currentTarget.value = x.name; setNaming(false) } }} />
                </form>
              ) : (
                <button type="button" className="vb-name" aria-pressed={on} onClick={() => (setNaming(false), setSaid(null), v.select(x.id))}>{x.name}</button>
              )}
              {on && !naming && <button type="button" className="vb-small" aria-label={`לשנות את השם של ${x.name}`} title="לשנות שם" onClick={() => setNaming(true)}><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3,13 L3.500,10 L11,2.500 L13.500,5 L6,12.500 Z" fill="none" stroke="currentColor" strokeWidth="1.400" strokeLinejoin="round" /></svg></button>}
              {on && !naming && v.book.list.length > 1 && <button type="button" className="vb-small" aria-label={`לסגור את ${x.name}`} title="לסגור" onClick={() => (setSaid(null), v.close(x.id))}><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4,4 L12,12 M12,4 L4,12" stroke="currentColor" strokeWidth="1.500" strokeLinecap="round" /></svg></button>}
            </div>
          )
        })}
        <button type="button" className="vb-add" aria-expanded={v.isBlank ? undefined : adding} onClick={() => (v.isBlank ? add('blank') : setAdding(!adding))}>+ גרסה נוספת</button>
      </div>
      <div className="vb-tools">
        <button type="button" disabled={!v.canBack} onClick={() => (setSaid(null), v.back())}><Arrow to="back" />צעד אחורה</button>
        <button type="button" disabled={!v.canForward} onClick={() => (setSaid(null), v.forward())}><Arrow to="forward" />צעד קדימה</button>
        <button type="button" disabled={v.isBlank} onClick={() => (v.reset(), setSaid('reset'))}>להתחיל מחדש</button>
        <button type="button" className="vb-save" aria-pressed={!!v.book.saved} onClick={() => (v.save(!v.book.saved), setSaid(v.book.saved ? null : 'saved'))}>{v.book.saved ? <span><span className="vb-long">המפה </span>שמורה</span> : <span>לשמור<span className="vb-long"> את המפה</span></span>}</button>
      </div>
      {adding && !v.isBlank && (
        <p className="vb-line">ממה להתחיל את הגרסה החדשה?
          <button type="button" onClick={() => add('copy')}>העתק של {v.now.name}</button>
          <button type="button" onClick={() => add('blank')}>מפה ריקה</button>
        </p>
      )}
      <p className="vb-line" role="status">
        {v.failed ? 'הדפדפן הזה לא מאפשר לשמור. השינויים יישארו רק עד שתסגרו את העמוד.'
          : v.closed ? <>{v.closed.v.name} נסגרה. <button type="button" onClick={v.reopen}>להחזיר</button></>
          : said === 'reset' && v.isBlank ? 'הגרסה הזאת התחילה מחדש. צעד אחורה יחזיר את מה שהיה.'
          : said === 'saved' && v.book.saved ? <>המפה על כל הגרסאות שלה נשמרה בדפדפן הזה, ושינויים נשמרים לבד. היא מחכה לכם ב<a href="#city">ניתוח מפה חדשה</a>.</> : null}
      </p>
    </section>
  )
}
