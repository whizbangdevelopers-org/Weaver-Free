// Copyright (c) 2026 whizBANG Developers LLC. All rights reserved.
// Licensed under AGPL-3.0 (Free) or BSL-1.1 (Solo/Team/Fabrick) with AI Training Restriction. See LICENSE.

/**
 * Weaver's half of the entitlement system.
 *
 * The key MECHANISM is vendored from `wbd-entitlement` and tested there. What is untested by that
 * suite — and can only be tested here — is whether Weaver wired it up correctly: its tier codes,
 * its lapse target, its authority manifest, and the single binding site.
 *
 * That distinction is the point of the split. A shared library's tests prove the mechanism works;
 * they cannot prove a given product used it right.
 */

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { generateKeyPairSync } from 'node:crypto'

import { WEAVER_PROFILE } from '../src/license-profile.js'
import { createVerifier } from '../src/entitlement/verify/verifier.js'
import { ed25519 } from './helpers/accepted-key.js'
import { createIssuer } from '../src/entitlement/issue/issuer.js'
import { parseManifest, resolveChannel } from '../src/entitlement/format/authority.js'
import { format, resolveConfig } from 'prettier'
import { renderAuthority, resolveOrEmpty } from '../../scripts/generate-license-authority.js'
import { ACCEPTED_PUBLIC_KEYS, CHANNEL, IS_RELEASE } from '../src/generated/license-authority.js'
import { TIERS, TIER_ORDER } from '../src/constants/vocabularies.js'
import {
  generateLicenseKey,
  parseLicenseKey,
  requireTier,
  acceptedKeyCount
} from '../src/license.js'

const MANIFEST = new URL('../src/license-authority.json', import.meta.url).pathname

function keypair() {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  return { privateKey, pub: (publicKey.export({ format: 'jwk' }) as { x: string }).x }
}

describe('WEAVER_PROFILE', () => {
  it('uses the WVR prefix', () => {
    expect(WEAVER_PROFILE.prefix).toBe('WVR')
  })

  it('maps every sellable tier to a code, and demo to none', () => {
    expect(WEAVER_PROFILE.codeForTier[TIERS.FREE]).toBe('FRE')
    expect(WEAVER_PROFILE.codeForTier[TIERS.SOLO]).toBe('WVS')
    expect(WEAVER_PROFILE.codeForTier[TIERS.TEAM]).toBe('WVT')
    expect(WEAVER_PROFILE.codeForTier[TIERS.FABRICK]).toBe('FAB')
    // demo is a product state, not something anyone buys. A code for it would be a tier someone
    // could mint.
    expect(WEAVER_PROFILE.codeForTier[TIERS.DEMO]).toBeUndefined()
  })

  it('refuses to mint the demo tier rather than emitting a broken key', () => {
    const { privateKey } = keypair()
    expect(() => createIssuer(WEAVER_PROFILE, privateKey).generateLicenseKey(TIERS.DEMO)).toThrow(
      /no code in codeForTier/
    )
  })

  it('still PARSES the retired PRE and ENT codes', () => {
    // The tier names these codes stood for are retired. Keys already in customers' hands were
    // signed with them and must keep resolving — retiring a NAME must never strand a licence
    // somebody paid for. (The names themselves are not repeated here; audit:vocabulary refuses
    // them in-tree and that decision is the authoritative record.)
    expect(WEAVER_PROFILE.tierForCode.PRE).toBe(TIERS.SOLO)
    expect(WEAVER_PROFILE.tierForCode.ENT).toBe(TIERS.FABRICK)
  })

  it('never MINTS a retired code', () => {
    const minted = Object.values(WEAVER_PROFILE.codeForTier)
    expect(minted).not.toContain('PRE')
    expect(minted).not.toContain('ENT')
  })

  it('lapses to Free, not demo — a lapsed customer keeps their own workloads', () => {
    expect(WEAVER_PROFILE.lapsedTier).toBe(TIERS.FREE)
  })

  it('round-trips every mintable tier through a real key', () => {
    const { privateKey, pub } = keypair()
    const issuer = createIssuer(WEAVER_PROFILE, privateKey)
    const verifier = createVerifier(WEAVER_PROFILE, [ed25519(pub)])

    for (const tier of [TIERS.FREE, TIERS.SOLO, TIERS.TEAM, TIERS.FABRICK] as const) {
      const key = issuer.generateLicenseKey(tier, { expiry: new Date('2099-01-01'), quantity: 2 })
      const parsed = verifier.parseLicenseKey(key)
      expect(parsed.tier, `tier ${tier}`).toBe(tier)
      expect(parsed.quantity).toBe(2)
    }
  })
})

describe('the generated authority module', () => {
  it('is a faithful projection of the manifest', () => {
    // Pattern 1 (source → generator → committed artifact → freshness check). The committed file is
    // what a Weaver-Free clone typechecks against, so it cannot be gitignored the way upstream's is.
    const manifest = parseManifest(JSON.parse(readFileSync(MANIFEST, 'utf-8')))
    const expected =
      Object.keys(manifest.keys).length === 0 ? [] : resolveChannel(manifest, CHANNEL)
    expect([...ACCEPTED_PUBLIC_KEYS]).toEqual(expected)
  })

  it('is built for a release channel', () => {
    expect(CHANNEL).toBe('release')
    expect(IS_RELEASE).toBe(true)
  })

  it('contains no test-kind key', () => {
    // resolveChannel enforces this at generation time; asserting it on the ARTIFACT closes the gap
    // where someone hand-edits the generated file. A test authority in a release build is a signing
    // oracle handed to anyone who has cloned the harness.
    const manifest = parseManifest(JSON.parse(readFileSync(MANIFEST, 'utf-8')))
    const testKeys = Object.values(manifest.keys)
      .filter(k => k.kind === 'test')
      .map(k => k.publicKey)
    const accepted = ACCEPTED_PUBLIC_KEYS.map(k => k.publicKey)
    for (const k of testKeys) expect(accepted).not.toContain(k)
  })
})

describe('the release trust set, after the ceremony', () => {
  /**
   * This was a guard that the trust set stayed EMPTY, named to fail the moment the production key
   * shipped, which it did on 2026-12-05 (`prod-2026`). The positive-path tests it asked for are in
   * config-tier.spec.ts. What it guards now is the opposite: an empty release trust set after the
   * ceremony means someone removed the key, and every customer's licence would resolve to Free.
   */
  it('trusts at least one key, every one of them a production key', () => {
    expect(ACCEPTED_PUBLIC_KEYS.length).toBeGreaterThan(0)
    expect(acceptedKeyCount).toBe(ACCEPTED_PUBLIC_KEYS.length)
    const manifest = parseManifest(JSON.parse(readFileSync(MANIFEST, 'utf-8')))
    const production = Object.values(manifest.keys)
      .filter(k => k.kind === 'production')
      .map(k => k.publicKey)
    for (const k of ACCEPTED_PUBLIC_KEYS) {
      expect(production).toContain(k.publicKey)
      expect(k.algorithm).toBe('ed25519')
    }
  })
})

describe('a key from outside the trust set — fail closed', () => {
  it('a real, correctly-minted key still resolves to nothing', () => {
    // The realistic attack: an operator with the source mints a syntactically perfect key. Only the
    // signature separates it from a real one, and the accepted set is what decides.
    const { privateKey } = keypair()
    const key = generateLicenseKey(TIERS.FABRICK, privateKey, { expiry: new Date('2099-01-01') })
    expect(key).toMatch(/^WVR-FAB-/)
    expect(() => parseLicenseKey(key)).toThrow('signature verification failed')
  })
})

describe('requireTier stays product policy', () => {
  it('allows an equal or higher tier', () => {
    expect(() => requireTier({ tier: TIERS.FABRICK }, TIERS.SOLO)).not.toThrow()
    expect(() => requireTier({ tier: TIERS.SOLO }, TIERS.SOLO)).not.toThrow()
  })

  it('rejects a lower tier with a 403', () => {
    try {
      requireTier({ tier: TIERS.FREE }, TIERS.FABRICK)
      expect.unreachable('should have thrown')
    } catch (err) {
      expect((err as { statusCode?: number }).statusCode).toBe(403)
    }
  })

  it('orders tiers the way the matrix does', () => {
    expect(TIER_ORDER[TIERS.FREE]).toBeLessThan(TIER_ORDER[TIERS.SOLO])
    expect(TIER_ORDER[TIERS.SOLO]).toBeLessThan(TIER_ORDER[TIERS.TEAM])
    expect(TIER_ORDER[TIERS.TEAM]).toBeLessThan(TIER_ORDER[TIERS.FABRICK])
  })
})

/**
 * The generator's channel handling.
 *
 * `resolveOrEmpty` tolerates ONE condition — a channel that is declared and empty, which is the
 * deliberate pre-ceremony state. It used to also swallow `unknown channel`, so a mistyped
 * `--channel` wrote a module stamped with the misspelling, trusting nothing, at exit 0.
 *
 * `allowEmpty` is switched on automatically while the manifest holds no keys, so that typo was a
 * silent success until the ceremony, and would be again in a manifest that emptied. These cases
 * hold a pre-ceremony manifest of their own, so they do not change meaning with the committed one.
 */
describe('generate-license-authority — channel resolution', () => {
  const PRE_CEREMONY = parseManifest({
    product: 'weaver',
    keys: {},
    channels: { release: [], dev: [] }
  })

  it('throws on an unknown channel even when empty channels are tolerated', () => {
    expect(() => resolveOrEmpty('realese', true, PRE_CEREMONY)).toThrow(/unknown channel/)
  })

  it('still tolerates a declared-but-empty channel — the pre-ceremony state', () => {
    // The IGNORE half. If this threw, a repo before its ceremony could not generate its artifact.
    expect(resolveOrEmpty('release', true, PRE_CEREMONY)).toEqual([])
  })

  it('refuses an empty channel when empties are not allowed', () => {
    expect(() => resolveOrEmpty('release', false, PRE_CEREMONY)).toThrow(/resolves to no keys/)
  })

  it('resolves the committed manifest when given none', () => {
    expect(resolveOrEmpty('release', false)).toEqual([...ACCEPTED_PUBLIC_KEYS])
  })
})

/**
 * The generated module sits inside `format:check`, and the freshness auditor reruns the generator
 * and compares bytes. So what the generator writes must already be what prettier makes of it, for
 * every key count. Otherwise each regeneration undoes a format and fails one gate or the other.
 * The manifest holds no keys before the ceremony, so the committed artifact only ever shows the
 * empty case. One and two keys are checked here, at an Ed25519 key's real length of 43 characters.
 */
describe('generate-license-authority — output is prettier-formatted', () => {
  const key = (c: string) => ed25519(c.repeat(43))
  const prettierFormat = async (src: string) => {
    const filepath = new URL('../src/generated/license-authority.ts', import.meta.url).pathname
    const config = await resolveConfig(filepath)
    return format(src, { ...config, filepath })
  }

  for (const [name, keys] of [
    ['no keys', []],
    ['one key', [key('A')]],
    ['two keys', [key('B'), ed25519(`a-_${'C'.repeat(40)}`)]]
  ] as const) {
    it(`is unchanged by prettier with ${name}`, async () => {
      const src = renderAuthority('release', keys)
      expect(await prettierFormat(src)).toBe(src)
    })
  }

  it('refuses a channel name that prettier would quote differently', () => {
    expect(() => renderAuthority("rel'ease", [])).toThrow(/not a channel name/)
  })
})
