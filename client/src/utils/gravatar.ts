export function gravatarUrl(email: string, size = 80): string {
  const normalized = email.trim().toLowerCase()
  const hash = simpleHash(normalized)
  return `https://www.gravatar.com/avatar/${hash}?s=${size}&d=identicon`
}

function simpleHash(str: string): string {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i)
    hash |= 0
  }
  return Math.abs(hash).toString(16).padStart(32, '0')
}
