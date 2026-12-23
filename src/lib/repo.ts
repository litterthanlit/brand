export interface RepoRef {
  owner: string
  name: string
}

/** Accepts owner/name or any github.com link into a repo. */
export function parseRepo(input: string): RepoRef | null {
  const m = input.trim().match(/^(?:https?:\/\/)?(?:www\.)?(?:github\.com\/)?([\w-]+)\/([\w.-]+?)(?:\.git)?(?:[/?#].*)?$/)
  return m && !/^\.+$/.test(m[2]) ? { owner: m[1], name: m[2] } : null
}
