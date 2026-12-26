// The way into the 3D walk of the research school, under its own heading. It stands beside what a page already has.
import { openWalk } from '../find/back'
import './to-arnon.css'

export function ToArnon({ small }: { small?: boolean }) {
  return (
    <section className={`ta${small ? ' is-small' : ''}`} aria-labelledby="ta-title">
      <h3 id="ta-title">בואו לראות לעומק את אתר המחקר שלנו, בית הספר ארנון</h3>
      <a href="#find/30015" onClick={(e) => (e.preventDefault(), openWalk('school-arnon'))}>להליכה בתלת־ממד</a>
    </section>
  )
}
