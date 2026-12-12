import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { Dialog, Field, inputClass } from './Dialog'
import { Button } from './Button'
import { useStore } from '../lib/store'

const IDEAS = ['Bio 101', 'Spanish verbs', 'Driving test', 'Interview prep', 'Art history', 'Kanji N5']

export function NewStackDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const createStack = useStore((s) => s.createStack)
  const [name, setName] = useState('')
  const [idea] = useState(() => IDEAS[Math.floor(Math.random() * IDEAS.length)])
  useEffect(() => {
    if (open) setName('')
  }, [open])
  return (
    <Dialog open={open} onClose={onClose} title="New stack">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          const id = createStack(name)
          onClose()
          navigate(`/app/stacks/${id}`)
        }}
      >
        <Field label="Name" hint="A topic: one subject, one exam, one language.">
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder={`e.g. ${idea}`} maxLength={80} autoFocus />
        </Field>
        <Button type="submit" size="lg" className="mt-6 w-full" disabled={!name.trim()}>
          Create stack
        </Button>
      </form>
    </Dialog>
  )
}
