type Passage = { title: string; passages: string[] }

export async function answerFrom(question: string, hits: Passage[]) {
  const key = process.env.GEMINI_API_KEY
  if (!key || hits.length === 0) return { fallback: true as const, answer: null }
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash'
  const sources = hits
    .map((hit) => `Document: ${hit.title}\n${hit.passages.join('\n')}`)
    .join('\n\n')
    .slice(0, 6000)
  const prompt = `Answer the question using only the passages. If they do not contain the answer, say you cannot find it. Name the document titles you used. Do not add facts.
Question: ${question.slice(0, 280)}
Passages:
${sources}`
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.1 },
        }),
      },
    )
    const body = (await response.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] }
    const answer = body.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? ''
    if (!response.ok || !answer) return { fallback: true as const, answer: null }
    return { fallback: false as const, answer: answer.slice(0, 1200) }
  } catch {
    return { fallback: true as const, answer: null }
  }
}
