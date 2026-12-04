// Copyright (c) 2026 whizBANG Developers LLC. All rights reserved.
// Licensed under AGPL-3.0 (Free) or BSL-1.1 (Solo/Team/Fabrick) with AI Training Restriction. See LICENSE.
//
// VENDORED from wbd-entitlement@42d03ca — do not edit here.
// Edit upstream, re-run scripts/vendor-entitlement.ts. audit:entitlement-vendor fails on drift.

import { SERIAL_LENGTH } from './payload.js'
import { PREFIX_RE } from './profile.js'

/**
 * The revocation list's text form, shared by the signer and the checker.
 *
 * A product whose keys can be revoked fetches a list signed with its own key and refuses any key
 * whose serial is on it. The list is plain lines, one fact each:
 *
 *     wbd-revocation-list 1
 *     alg ed25519
 *     product GAN
 *     sequence 42
 *     signed-at 2026-12-03T00:00:00.000Z
 *     serial 0A1B2C3D
 *     signature <base32 Ed25519 signature over every line above it>
 *
 * **Canonical, so one list has exactly one encoding.** Serials are strictly ascending with no
 * duplicate, the sequence has no leading zero, and the time is the exact string
 * `Date.toISOString()` gives. A parser that accepted a reordering would accept a body whose bytes
 * differ from what was signed while meaning the same, and the signature would then be checked
 * against bytes nobody wrote.
 *
 * **Its signed bytes can never be a key's.** A key signs `PREFIX-TIER-PAYLOAD`, whose prefix is
 * uppercase by the profile's rule; a list's signed bytes start with the lowercase magic line. So a
 * signature over one is never a valid signature over the other.
 *
 * **The algorithm is a field from the first list.** It is `ed25519` today. A list that names any
 * other is refused rather than guessed at, so a later algorithm is added deliberately, never
 * inferred from a signature's length.
 */

export const LIST_MAGIC = 'wbd-revocation-list 1'
export const LIST_ALGORITHMS = ['ed25519'] as const
export type ListAlgorithm = (typeof LIST_ALGORITHMS)[number]

export interface RevocationListFields {
  product: string
  sequence: number
  signedAt: Date
  /** Any order on input; the body holds them ascending and unique. */
  serials: readonly string[]
  alg?: ListAlgorithm
}

export interface ParsedRevocationList {
  alg: ListAlgorithm
  product: string
  sequence: number
  signedAt: Date
  serials: readonly string[]
}

export class RevocationListError extends Error {
  override name = 'RevocationListError'
}

const SERIAL_RE = new RegExp(`^[A-Z0-9]{${SERIAL_LENGTH}}$`)
const SEQUENCE_RE = /^(0|[1-9][0-9]*)$/

function checkSerial(serial: string): void {
  if (!SERIAL_RE.test(serial)) {
    throw new RevocationListError(`a serial must be ${SERIAL_LENGTH} uppercase base36 characters, got '${serial}'`)
  }
}

/** The canonical body: every line the signature covers, each ending in a newline. */
export function listBody(fields: RevocationListFields): string {
  const alg = fields.alg ?? 'ed25519'
  if (!(LIST_ALGORITHMS as readonly string[]).includes(alg)) {
    throw new RevocationListError(`unknown algorithm '${alg}'`)
  }
  if (!PREFIX_RE.test(fields.product)) {
    throw new RevocationListError(`product must be 2-8 uppercase alphanumerics, got '${fields.product}'`)
  }
  if (!Number.isSafeInteger(fields.sequence) || fields.sequence < 0) {
    throw new RevocationListError(`sequence must be a non-negative integer, got ${fields.sequence}`)
  }
  if (Number.isNaN(fields.signedAt.getTime())) throw new RevocationListError('signed-at is not a valid time')
  for (const s of fields.serials) checkSerial(s)
  const serials = [...new Set(fields.serials)].sort()
  const lines = [
    LIST_MAGIC,
    `alg ${alg}`,
    `product ${fields.product}`,
    `sequence ${fields.sequence}`,
    `signed-at ${fields.signedAt.toISOString()}`,
    ...serials.map((s) => `serial ${s}`),
  ]
  return lines.map((l) => `${l}\n`).join('')
}

/** Split a list into the body its signature covers and the signature. Reads no field. */
export function splitSignedList(text: string): { body: string; signature: string } {
  if (!text.endsWith('\n')) throw new RevocationListError('a list ends with a newline')
  const withoutLast = text.slice(0, -1)
  const cut = withoutLast.lastIndexOf('\n')
  if (cut < 0) throw new RevocationListError('a list has a body and a signature line')
  const body = text.slice(0, cut + 1)
  const last = withoutLast.slice(cut + 1)
  const m = /^signature ([A-Z2-7]+)$/.exec(last)
  if (!m || !m[1]) throw new RevocationListError('the last line must be `signature <base32>`')
  return { body, signature: m[1] }
}

/**
 * Read a body's fields, refusing anything not in canonical form.
 *
 * Call this only on a body whose signature has already been checked: until then every field is
 * whatever the sender chose.
 */
export function parseListBody(body: string): ParsedRevocationList {
  if (!body.endsWith('\n')) throw new RevocationListError('a list body ends with a newline')
  const lines = body.slice(0, -1).split('\n')
  const take = (i: number, key: string): string => {
    const line = lines[i]
    if (line === undefined || !line.startsWith(`${key} `)) {
      throw new RevocationListError(`line ${i + 1} must be \`${key} …\``)
    }
    return line.slice(key.length + 1)
  }
  if (lines[0] !== LIST_MAGIC) throw new RevocationListError(`the first line must be '${LIST_MAGIC}'`)
  const alg = take(1, 'alg')
  if (!(LIST_ALGORITHMS as readonly string[]).includes(alg)) {
    throw new RevocationListError(`unknown algorithm '${alg}'`)
  }
  const product = take(2, 'product')
  if (!PREFIX_RE.test(product)) throw new RevocationListError(`product '${product}' is not a product prefix`)
  const seqText = take(3, 'sequence')
  if (!SEQUENCE_RE.test(seqText)) throw new RevocationListError(`sequence '${seqText}' is not canonical`)
  const sequence = Number(seqText)
  if (!Number.isSafeInteger(sequence)) throw new RevocationListError(`sequence '${seqText}' is too large`)
  const signedAtText = take(4, 'signed-at')
  const signedAt = new Date(signedAtText)
  if (Number.isNaN(signedAt.getTime()) || signedAt.toISOString() !== signedAtText) {
    throw new RevocationListError(`signed-at '${signedAtText}' is not a canonical ISO time`)
  }
  const serials: string[] = []
  for (let i = 5; i < lines.length; i++) {
    const s = take(i, 'serial')
    checkSerial(s)
    const prev = serials[serials.length - 1]
    if (prev !== undefined && s <= prev) {
      throw new RevocationListError(`serials must be strictly ascending: '${s}' follows '${prev}'`)
    }
    serials.push(s)
  }
  return { alg: alg as ListAlgorithm, product, sequence, signedAt, serials }
}
