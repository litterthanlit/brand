import { useId, useState } from 'react'
import { kitHref } from '../hooks/useHashRoute'
import { parseRepo } from '../lib/repo'

/** Asks for a GitHub repo and opens its brand kit. */
export function RepoForm({ className = '' }: { className?: string }) {
  const id = useId()
  const [value, setValue] = useState('')
  const [error, setError] = useState(false)
  return (
    <form
      className={`relative ${className}`}
      onSubmit={(e) => {
        e.preventDefault()
        const repo = parseRepo(value)
        setError(!repo)
        if (repo) location.hash = kitHref(repo)
      }}
    >
      <div className="flex h-10 items-center rounded-full bg-paper-2 pr-1 pl-4 transition-colors duration-200 focus-within:bg-line-2 hover:bg-line-2">
        <label htmlFor={id} className="sr-only">
          GitHub repo
        </label>
        {/* 16px on phones, or iOS zooms the page when the field is focused */}
        <input
          id={id}
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setError(false)
          }}
          placeholder="github.com/owner/name"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={error}
          aria-describedby={error ? `${id}-error` : undefined}
          className="min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-ink-3 sm:text-[14px]"
        />
        <button type="submit" className="h-8 shrink-0 rounded-full bg-ink px-4 text-[13px] font-medium text-paper transition-opacity duration-200 hover:opacity-85">
          Make a kit
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="absolute top-full left-4 z-10 mt-2 text-[13px] text-accent-ink">
          That does not look like a GitHub repo. Try owner/name.
        </p>
      )}
    </form>
  )
}
