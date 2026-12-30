import RefreshRounded from '~icons/material-symbols/refresh-rounded'
import type { ReactNode } from 'react'
import { Button } from '@nyanpasu/ui/button'
import { usePublish } from '@/components/activity/activity-provider'
import { useBlockTask } from '@/components/providers/block-task-provider'
import {
  calculateSubscriptionQuota,
  subscriptionExpiryTimestamp,
  type SubscriptionQuota,
} from '@/components/widgets/dashboard-daily-utils'
import { m } from '@/paraglide/messages'
import { getLocale } from '@/paraglide/runtime'
import { formatError } from '@/utils'
import { formatDate, formatRelativeTime } from '@/utils/date'
import { formatBytes } from '@/utils/format-bytes'
import { useLockFn } from '@nyanpasu/hooks'
import {
  compositionMembersOf,
  getRemoteSource,
  isConfigItem,
  useProfileMutations,
  useTrafficReport,
} from '@nyanpasu/query'
import type { ProfileItem_Serialize } from '@nyanpasu/rpc/types'
import { cn } from '@nyanpasu/utils'
import ProfileCardAction from './profile-card-action'
import ProfileCardContentSummary from './profile-card-content-summary'

export function ProfileCardUpdate({
  profile,
  disabled,
}: {
  profile: ProfileItem_Serialize
  disabled: boolean
}) {
  const { update } = useProfileMutations()
  const publish = usePublish()
  const key = 'profile.manual:' + profile.uid
  const task = useBlockTask('update-remote-profile-' + profile.uid, () =>
    update.mutateAsync({ uid: profile.uid, option: null }),
  )
  const refresh = useLockFn(async () => {
    try {
      await task.execute()
      publish({ type: 'remove', key })
    } catch (error) {
      publish({
        type: 'upsert',
        notice: {
          key,
          source: 'profile',
          severity: 'error',
          title: {
            key: 'activity_manual_refresh',
            params: { name: profile.name },
          },
          detail: formatError(error),
          actions: [{ kind: 'details' }, { kind: 'profile', id: profile.uid }],
        },
      })
    }
  })

  return (
    <ProfileCardAction label={m.profile_subscription_update()}>
      <Button
        icon
        className="size-8 shrink-0"
        disabled={disabled}
        loading={task.isPending}
        aria-label={m.profile_subscription_update()}
        onClick={refresh}
      >
        <RefreshRounded className="size-5" aria-hidden />
      </Button>
    </ProfileCardAction>
  )
}

export default function ProfileCardSubscription({
  profile,
  featured,
}: {
  profile: ProfileItem_Serialize
  featured: boolean
}) {
  const remote = getRemoteSource(profile)
  const quota = isConfigItem(profile)
    ? calculateSubscriptionQuota(remote?.subscription)
    : null
  const expiry = subscriptionExpiryTimestamp(remote?.subscription?.expire)
  const remainingLabel = m.profile_card_remaining()

  return (
    <div
      data-slot="profile-card-subscription"
      className="flex min-h-0 flex-1 flex-col justify-evenly gap-1"
    >
      {isConfigItem(profile) && (
        <ProfileCardMetric
          label={remainingLabel}
          value={quota ? formatBytes(quota.remaining) : undefined}
          hint={
            quota
              ? m.profile_card_total({
                  total: formatBytes(quota.total),
                })
              : m.profile_card_quota_unknown()
          }
          showHint={featured || !quota}
        >
          {quota && quota.overage > 0 && (
            <p className="text-error text-xs">
              {m.profile_card_overage({
                value: formatBytes(quota.overage),
              })}
            </p>
          )}
        </ProfileCardMetric>
      )}

      <div
        className={cn(
          'text-on-surface-variant flex flex-wrap gap-x-4 gap-y-1 text-xs',
          !featured && 'hidden',
        )}
      >
        {remote?.updated_at ? (
          <span>
            {m.profile_subscription_updated_at({
              updated: formatRelativeTime(
                remote.updated_at * 1000,
                Date.now(),
                getLocale(),
              ),
            })}
          </span>
        ) : null}
        {expiry && (
          <span>
            {m.profile_subscription_expires_in({
              expires: formatDate(expiry, 'yyyy-MM-dd'),
            })}
          </span>
        )}
      </div>
    </div>
  )
}

function ProfileCardMetric({
  label,
  value,
  hint,
  children,
  showHint = true,
}: {
  label: string
  value?: string
  hint: string
  children?: ReactNode
  showHint?: boolean
}) {
  return (
    <>
      <div className="flex min-w-0 items-baseline gap-1.5">
        <p className="text-on-surface-variant shrink-0 text-xs">{label}</p>
        {value !== undefined && (
          <p
            data-slot="profile-card-remaining"
            className="text-xl leading-[22px] font-medium tabular-nums"
          >
            {value}
          </p>
        )}
        {showHint && hint && (
          <p className="text-on-surface-variant ml-auto min-w-0 truncate text-xs">
            {hint}
          </p>
        )}
      </div>
      {children}
    </>
  )
}

export type CompositionMemberQuota = {
  uid: string
  name: string
  quota: SubscriptionQuota
  expiry: number | null
}

/** Quota of each member of a composition; members without quota are skipped. */
export function compositionMemberQuotasOf(
  profile: ProfileItem_Serialize,
  profiles: ProfileItem_Serialize[],
): CompositionMemberQuota[] {
  if (!isConfigItem(profile) || profile.config.type !== 'composition') return []

  const uids = new Set([
    ...(profile.config.base ? [profile.config.base] : []),
    ...compositionMembersOf(profile).map((member) => member.profile),
  ])

  return [...uids].flatMap((uid) => {
    const member = profiles.find((item) => item.uid === uid)
    if (!member || !isConfigItem(member)) return []

    const subscription = getRemoteSource(member)?.subscription
    const quota = calculateSubscriptionQuota(subscription)
    if (!quota) return []

    return [
      {
        uid,
        name: member.name,
        quota,
        expiry: subscriptionExpiryTimestamp(subscription?.expire),
      },
    ]
  })
}

export function ProfileCardMemberQuotas({
  quotas,
}: {
  quotas: CompositionMemberQuota[]
}) {
  return (
    <div
      data-slot="profile-card-member-quotas"
      className="flex min-h-0 flex-1 flex-col justify-evenly gap-1"
    >
      {quotas.map(({ uid, name, quota, expiry }) => (
        <div
          key={uid}
          data-slot="profile-card-member-quota"
          className="flex min-w-0 flex-col gap-0.5"
        >
          <div className="flex min-w-0 items-baseline justify-between gap-2 text-xs">
            <span className="truncate">{name}</span>
            <span className="shrink-0 font-medium tabular-nums">
              {formatBytes(quota.remaining)}
              <span className="text-on-surface-variant font-normal">
                {' '}
                {m.profile_card_total({ total: formatBytes(quota.total) })}
              </span>
            </span>
          </div>

          {expiry && (
            <p className="text-on-surface-variant text-xs">
              {m.profile_subscription_expires_in({
                expires: formatDate(expiry, 'yyyy-MM-dd'),
              })}
            </p>
          )}
        </div>
      ))}
    </div>
  )
}

export function ProfileCardTraffic({
  profile,
  featured,
}: {
  profile: ProfileItem_Serialize
  featured: boolean
}) {
  const report = useTrafficReport(
    {
      metric: 'bytes',
      query: {
        range: 'last24_hours',
        scope: 'all',
        filters: [{ dimension: 'profile', value: profile.uid }],
      },
      rankings: [],
      ranking_limit: 1,
      topology: null,
    },
    { refetchInterval: 10_000 },
  )
  const usage = report.data?.total
  const total = usage ? usage.bytes.upload + usage.bytes.download : undefined

  return (
    <div
      data-slot="profile-card-subscription"
      className="flex min-h-0 flex-1 flex-col justify-evenly gap-1"
    >
      <ProfileCardMetric
        label={m.profile_card_recorded_traffic()}
        value={
          total !== undefined && !report.isPlaceholderData
            ? formatBytes(total)
            : undefined
        }
        hint={
          report.isError
            ? m.profile_card_traffic_error()
            : !usage || report.isPlaceholderData
              ? m.profile_card_traffic_loading()
              : ''
        }
      />
      {featured &&
        usage &&
        (usage.bytes.upload > 0 || usage.bytes.download > 0) &&
        !report.isPlaceholderData && (
          <div className="text-on-surface-variant flex flex-wrap gap-x-4 gap-y-1 text-xs">
            <span>
              {m.dashboard_widget_traffic_report_download({
                value: formatBytes(usage.bytes.download),
              })}
            </span>
            <span>
              {m.dashboard_widget_traffic_report_upload({
                value: formatBytes(usage.bytes.upload),
              })}
            </span>
          </div>
        )}
      {isConfigItem(profile) && profile.config.type === 'file' && (
        <ProfileCardContentSummary uid={profile.uid} />
      )}
    </div>
  )
}
