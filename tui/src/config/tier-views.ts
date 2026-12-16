// Copyright (c) 2026 whizBANG Developers LLC. All rights reserved.
// Licensed under AGPL-3.0 (Free) or BSL-1.1 (Solo/Team/Fabrick) with AI Training Restriction. See LICENSE.
import { TIERS, type TierName } from '../constants/vocabularies.js'

export const TIER_ORDER: Record<string, number> = {
  [TIERS.DEMO]: 99, // demo sees everything
  [TIERS.FREE]: 1,
  [TIERS.SOLO]: 2,
  [TIERS.TEAM]: 3,
  [TIERS.FABRICK]: 4
}

export interface TierViewConfig {
  minimumTier: Exclude<TierName, typeof TIERS.DEMO>
  loader: () => Promise<Record<string, unknown>>
  exportName: string
  featureName: string
  featureDescription: string
  features: string[]
}

// Each paid view's import carries a @ts-ignore on the line directly above it, because the Free
// repository has no components/weaver/ or components/fabrick/ and its build would otherwise fail to
// compile. A suppression covers only the next line, so it sits on the import itself, inside the
// try: when prettier split each loader over several lines on 2026-11-22, the suppressions were
// left above `loader:` and the Free build failed. A unit test holds every import to it.
export const TIER_VIEWS: Record<string, TierViewConfig> = {
  network: {
    minimumTier: TIERS.SOLO,
    loader: async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore - tier-gated path sync-excluded from Free repo
        return await import('../components/weaver/NetworkView.js')
      } catch (err) {
        const code = (err as NodeJS.ErrnoException)?.code
        if (code !== 'ERR_MODULE_NOT_FOUND' && code !== 'MODULE_NOT_FOUND')
          console.error('[tier-views] weaver view present but failed to load:', err)
        return { default: () => null }
      }
    },
    exportName: 'NetworkView',
    featureName: 'Network Topology',
    featureDescription: 'View bridge topology, VM network mappings, and connectivity status.',
    features: ['Bridge visualization', 'VM-to-bridge mapping', 'Network status monitoring']
  },
  templates: {
    minimumTier: TIERS.SOLO,
    loader: async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore - tier-gated path sync-excluded from Free repo
        return await import('../components/weaver/TemplatesView.js')
      } catch (err) {
        const code = (err as NodeJS.ErrnoException)?.code
        if (code !== 'ERR_MODULE_NOT_FOUND' && code !== 'MODULE_NOT_FOUND')
          console.error('[tier-views] weaver view present but failed to load:', err)
        return { default: () => null }
      }
    },
    exportName: 'TemplatesView',
    featureName: 'VM Templates',
    featureDescription: 'Pre-configured VM templates for common workloads.',
    features: ['Built-in templates', 'Custom templates', 'One-click VM creation']
  },
  'host-detail': {
    minimumTier: TIERS.FREE,
    loader: async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore - tier-gated path sync-excluded from Free repo
        return await import('../components/weaver/HostDetailView.js')
      } catch (err) {
        const code = (err as NodeJS.ErrnoException)?.code
        if (code !== 'ERR_MODULE_NOT_FOUND' && code !== 'MODULE_NOT_FOUND')
          console.error('[tier-views] weaver view present but failed to load:', err)
        return { default: () => null }
      }
    },
    exportName: 'HostDetailView',
    featureName: 'Host Information',
    featureDescription:
      'Basic host info at all tiers. CPU topology, disk, and live metrics require Weaver Solo.',
    features: ['Basic host info', 'CPU topology (Solo)', 'Disk usage (Solo)', 'Live metrics (Solo)']
  },
  notifications: {
    minimumTier: TIERS.FREE,
    loader: async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore - tier-gated path sync-excluded from Free repo
        return await import('../components/weaver/NotificationsView.js')
      } catch (err) {
        const code = (err as NodeJS.ErrnoException)?.code
        if (code !== 'ERR_MODULE_NOT_FOUND' && code !== 'MODULE_NOT_FOUND')
          console.error('[tier-views] weaver view present but failed to load:', err)
        return { default: () => null }
      }
    },
    exportName: 'NotificationsView',
    featureName: 'Notifications',
    featureDescription: 'View system events, VM lifecycle alerts, and error notifications.',
    features: ['Event history', 'Severity filtering', 'VM lifecycle alerts']
  },
  settings: {
    minimumTier: TIERS.FREE,
    loader: async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore - tier-gated path sync-excluded from Free repo
        return await import('../components/weaver/SettingsView.js')
      } catch (err) {
        const code = (err as NodeJS.ErrnoException)?.code
        if (code !== 'ERR_MODULE_NOT_FOUND' && code !== 'MODULE_NOT_FOUND')
          console.error('[tier-views] weaver view present but failed to load:', err)
        return { default: () => null }
      }
    },
    exportName: 'SettingsView',
    featureName: 'Settings',
    featureDescription: 'Configure AI agent, view connection info, and manage preferences.',
    features: ['AI agent configuration', 'Connection info', 'Tier display']
  },
  users: {
    minimumTier: TIERS.FABRICK,
    loader: async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore - tier-gated path sync-excluded from Free repo
        return await import('../components/fabrick/UsersView.js')
      } catch (err) {
        const code = (err as NodeJS.ErrnoException)?.code
        if (code !== 'ERR_MODULE_NOT_FOUND' && code !== 'MODULE_NOT_FOUND')
          console.error('[tier-views] weaver view present but failed to load:', err)
        return { default: () => null }
      }
    },
    exportName: 'UsersView',
    featureName: 'User Management',
    featureDescription: 'Manage users, roles, and permissions across your organization.',
    features: ['User listing', 'Role management', 'User detail view']
  },
  'user-detail': {
    minimumTier: TIERS.FABRICK,
    loader: async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore - tier-gated path sync-excluded from Free repo
        return await import('../components/fabrick/UserDetailView.js')
      } catch (err) {
        const code = (err as NodeJS.ErrnoException)?.code
        if (code !== 'ERR_MODULE_NOT_FOUND' && code !== 'MODULE_NOT_FOUND')
          console.error('[tier-views] weaver view present but failed to load:', err)
        return { default: () => null }
      }
    },
    exportName: 'UserDetailView',
    featureName: 'User Details',
    featureDescription: 'View user info, resource quotas, and per-VM access control.',
    features: ['User profile', 'Resource quotas', 'VM access control']
  },
  audit: {
    minimumTier: TIERS.FABRICK,
    loader: async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore - tier-gated path sync-excluded from Free repo
        return await import('../components/fabrick/AuditView.js')
      } catch (err) {
        const code = (err as NodeJS.ErrnoException)?.code
        if (code !== 'ERR_MODULE_NOT_FOUND' && code !== 'MODULE_NOT_FOUND')
          console.error('[tier-views] weaver view present but failed to load:', err)
        return { default: () => null }
      }
    },
    exportName: 'AuditView',
    featureName: 'Audit Log',
    featureDescription: 'Track all user actions, VM operations, and security events.',
    features: ['Action history', 'User attribution', 'Success/failure tracking']
  },
  'fleet-bridges': {
    minimumTier: TIERS.FABRICK,
    loader: async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore - tier-gated path sync-excluded from Free repo
        return await import('../components/fabrick/FleetBridgesView.js')
      } catch (err) {
        const code = (err as NodeJS.ErrnoException)?.code
        if (code !== 'ERR_MODULE_NOT_FOUND' && code !== 'MODULE_NOT_FOUND')
          console.error('[tier-views] weaver view present but failed to load:', err)
        return { default: () => null }
      }
    },
    exportName: 'FleetBridgesView',
    featureName: 'Fleet Bridges',
    featureDescription:
      'Fleet virtual bridges — AI-operated routing across hosts. Replaces K8s CNI, ingress, and rollout controllers.',
    features: [
      'Fleet bridge overview',
      'Endpoint weights',
      'Blue/green deployment',
      'Cordon status'
    ]
  }
}
