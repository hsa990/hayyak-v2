import type { HostStatus } from './types'
import { STATUS_LABEL_AR } from './labels'

export function StatusBadge({ status }: { status: HostStatus }) {
  return <span className={`badge badge-${status}`}>{STATUS_LABEL_AR[status]}</span>
}
