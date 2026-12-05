// Copyright (c) 2026 whizBANG Developers LLC. All rights reserved.
// Licensed under AGPL-3.0 (Free) or BSL-1.1 (Solo/Team/Fabrick) with AI Training Restriction. See LICENSE.
//
// A test's accepted key, declaring its algorithm: a verifier is bound with keys that say what
// they are, and reads that rather than inferring it from the key.

import type { AcceptedKey } from '../../src/entitlement/format/authority.js'

export function ed25519(publicKey: string): AcceptedKey {
  return { publicKey, algorithm: 'ed25519' }
}
