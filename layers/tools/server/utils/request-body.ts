import type { H3Event } from 'h3'
import { createError, getHeader } from 'h3'
import { parseUrlLines } from './http-inspect.ts'

export const DEFAULT_MAX_URL_LENGTH = 2_048

function concatChunks(chunks: Uint8Array[], total: number): Uint8Array {
  const bytes = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}

/**
 * Read a JSON object request body with a streaming byte limit before buffering.
 * Rejects oversized payloads with HTTP 413 and malformed payloads with HTTP 400.
 */
export async function readJsonBodyCapped(
  event: H3Event,
  maxBytes: number,
): Promise<Record<string, unknown>> {
  const contentLengthHeader = getHeader(event, 'content-length')
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader)
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      throw createError({
        statusCode: 413,
        message: 'Request body is too large.',
      })
    }
  }

  const stream = event.req.body
  if (!stream)
    return {}

  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let total = 0

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done)
        break
      if (!value)
        continue
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel().catch(() => {
          // Cancelling an already-closed stream does not change the 413 rejection.
        })
        throw createError({
          statusCode: 413,
          message: 'Request body is too large.',
        })
      }
      chunks.push(value)
    }
  }
  finally {
    reader.releaseLock()
  }

  if (total === 0)
    return {}

  const rawText = new TextDecoder('utf-8').decode(concatChunks(chunks, total)).trim()
  if (!rawText)
    return {}

  let parsed: unknown
  try {
    parsed = JSON.parse(rawText)
  }
  catch {
    throw createError({
      statusCode: 400,
      message: 'Request body must be valid JSON.',
    })
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw createError({
      statusCode: 400,
      message: 'Request body must be a JSON object.',
    })
  }

  return parsed as Record<string, unknown>
}

/** Extract and validate a single `url` string field from a parsed JSON body. */
export function parseSingleUrlInput(
  body: Record<string, unknown>,
  emptyMessage = 'Enter a URL to check.',
  maxLength = DEFAULT_MAX_URL_LENGTH,
): string {
  if (typeof body.url !== 'string') {
    throw createError({
      statusCode: 400,
      message: emptyMessage,
    })
  }
  const trimmed = body.url.trim()
  if (!trimmed) {
    throw createError({
      statusCode: 400,
      message: emptyMessage,
    })
  }
  if (trimmed.length > maxLength) {
    throw createError({
      statusCode: 400,
      message: `URL must be ${maxLength} characters or fewer.`,
    })
  }
  return trimmed
}

/** Extract and validate a bulk `urls` string array field from a parsed JSON body. */
export function parseBulkUrlInput(
  body: Record<string, unknown>,
  maxUrls = 10,
  maxUrlLength = DEFAULT_MAX_URL_LENGTH,
): string[] {
  if (!Array.isArray(body.urls)) {
    throw createError({
      statusCode: 400,
      message: 'Provide an array of URLs.',
    })
  }

  for (const item of body.urls) {
    if (typeof item !== 'string') {
      throw createError({
        statusCode: 400,
        message: 'Every entry in urls must be a string.',
      })
    }
    if (item.trim().length > maxUrlLength) {
      throw createError({
        statusCode: 400,
        message: `Each URL must be ${maxUrlLength} characters or fewer.`,
      })
    }
  }

  const urls = parseUrlLines(body.urls as string[], maxUrls)
  if (urls.length === 0) {
    throw createError({
      statusCode: 400,
      message: 'Enter at least one URL.',
    })
  }

  return urls
}
