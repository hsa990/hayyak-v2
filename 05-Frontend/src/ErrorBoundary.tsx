// One screen fails, not the whole demo: a crash shows a short bilingual message with a way back,
// instead of a blank page in front of the judges.
import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props { children: ReactNode }
interface State { failed: boolean }

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }
  static getDerivedStateFromError(): State { return { failed: true } }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error('HAYYAK screen error', error, info.componentStack) }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="crash" role="alert">
        <div className="crash-card">
          <h1 lang="ar" dir="rtl">تعذّر عرض هذه الشاشة</h1>
          <p lang="ar" dir="rtl">بياناتك التجريبية محفوظة. أعد التحميل أو ارجع إلى شاشة البداية.</p>
          <p lang="en" dir="ltr">This screen could not be shown. Your demo data is safe: reload, or go back to the start.</p>
          <div className="crash-actions">
            <button type="button" onClick={() => window.location.reload()}>إعادة التحميل · Reload</button>
            <a href="#/" onClick={() => this.setState({ failed: false })}>شاشة البداية · Start</a>
          </div>
        </div>
      </div>
    )
  }
}
