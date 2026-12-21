// Input has already passed JSON.parse. Keep the original tokens because
// parsing and serializing can round numbers and collapse duplicate keys.
export function minifyJson(text: string): string {
  let quoted = false
  let start = 0
  let output = ''
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (quoted && char === '\\') {
      i++
      continue
    }
    if (char === '"')
      quoted = !quoted
    if (!quoted && (char === ' ' || char === '\n' || char === '\r' || char === '\t')) {
      output += text.slice(start, i)
      start = i + 1
    }
  }
  return output + text.slice(start)
}
