import { useState } from 'react'
import { LIGHTS, type LightId } from '../lib/lights'
import { readPrefs, savePrefs } from '../lib/prefs'
import { SaveForm, Section } from './Account'
import { PageHead } from './parts'
import { ThemePicker } from './Shell'
import { useStudio } from './store'

export default function Preferences() {
  const { session } = useStudio()
  const [prefs] = useState(() => readPrefs(session))
  return (
    <>
      <PageHead title="Configurações" />
      <Section title="Tema" text="Sistema acompanha o claro ou escuro do seu computador.">
        <div className="max-w-[420px]"><ThemePicker /></div>
      </Section>
      <Section title="Padrão dos renders" text="Já vem preenchido em todo render novo. Dá para mudar na hora.">
        <SaveForm action="Salvar" work={async (form) => {
          await savePrefs({ light: form.get('light') as LightId, notes: String(form.get('notes')).trim() })
          return 'Salvo.'
        }}>
          <label className="grid gap-2 font-medium">Luz
            <select name="light" className="field font-normal" defaultValue={prefs.light}>
              {LIGHTS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <label className="grid gap-2 font-medium">Observações
            <textarea name="notes" className="field min-h-28 resize-y font-normal" maxLength={600} defaultValue={prefs.notes} placeholder="Ex.: marcenaria sempre em freijó, metais em preto fosco" />
          </label>
        </SaveForm>
      </Section>
    </>
  )
}
