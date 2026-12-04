// Copyright (c) 2026 whizBANG Developers LLC. All rights reserved.
// Licensed under AGPL-3.0 (Free) or BSL-1.1 (Solo/Team/Fabrick) with AI Training Restriction. See LICENSE.
//
// VENDORED from wbd-entitlement@42d03ca — do not edit here.
// Edit upstream, re-run scripts/vendor-entitlement.ts. audit:entitlement-vendor fails on drift.

import { parseListBody, RevocationListError, splitSignedList } from '../format/revocation-list.js'
import type { ProductProfile } from '../format/profile.js'
import type { Verifier } from './verifier.js'

/**
 * Checking a revocation list against the product's own accepted keys.
 *
 * It uses the same bound verifier as the product's keys, so a list is trusted exactly as far as a
 * key is: the public keys come from the build, never from the list, its server or configuration.
 * Whoever serves the list can withhold a newer one, which `stale` and the sequence show; they
 * cannot add a serial, because they cannot sign.
 *
 * What a stale list makes the product do is the product's decision. This returns `stale` and
 * never decides it.
 */

export interface ListCheckOptions {
  /** The highest sequence this product has accepted. A lower one is refused; the same one is not. */
  lastSequence?: number
  /** How old `signed-at` may be before the list reads as stale. The product sets it; there is no default. */
  maxAgeMs: number
  /** Injectable for tests. */
  now?: Date
}

export interface CheckedRevocationList {
  product: string
  sequence: number
  signedAt: Date
  /** True when the list is older than `maxAgeMs`. Its serials are still revoked. */
  stale: boolean
  revoked: ReadonlySet<string>
  isRevoked(serial: string): boolean
}

export function checkRevocationList<TTier extends string>(
  verifier: Verifier<TTier>,
  profile: ProductProfile<TTier>,
  text: string,
  options: ListCheckOptions,
): CheckedRevocationList {
  if (!Number.isFinite(options.maxAgeMs) || options.maxAgeMs <= 0) {
    throw new RevocationListError('maxAgeMs must be a positive number of milliseconds')
  }
  const { body, signature } = splitSignedList(text)
  // Verify BEFORE reading a field: until the signature passes, every line is the sender's choice.
  if (!verifier.verifySignature(body, signature)) {
    throw new RevocationListError('revocation list: signature verification failed')
  }
  const list = parseListBody(body)
  if (list.product !== profile.prefix) {
    throw new RevocationListError(`revocation list is for '${list.product}', not '${profile.prefix}'`)
  }
  if (options.lastSequence !== undefined && list.sequence < options.lastSequence) {
    throw new RevocationListError(
      `revocation list sequence ${list.sequence} is older than the last accepted, ${options.lastSequence}`,
    )
  }
  const now = options.now ?? new Date()
  const revoked: ReadonlySet<string> = new Set(list.serials)
  return {
    product: list.product,
    sequence: list.sequence,
    signedAt: list.signedAt,
    stale: now.getTime() - list.signedAt.getTime() > options.maxAgeMs,
    revoked,
    isRevoked: (serial: string) => revoked.has(serial),
  }
}
