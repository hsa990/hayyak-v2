// The judges' screen: visitor phone beside the host dashboard.
import HostPage from '../host/HostPage'
import VisitorPage from '../visitor/VisitorPage'

export default function SplitPage() {
  return (
    <div className="split">
      <div className="split-visitor"><VisitorPage /></div>
      <div className="split-host"><HostPage /></div>
    </div>
  )
}
