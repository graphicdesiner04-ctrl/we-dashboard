import { Component, type ReactNode } from 'react'

/** Keeps the app usable when one page fails, for example a page file replaced by a newer release. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: unknown) { console.error(error) }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div role="alert" className="card p-8 text-center max-w-md mx-auto mt-10" dir="rtl">
        <p className="font-bold text-primary mb-1">الصفحة ما فتحتش</p>
        <p className="text-sm text-secondary mb-4">ممكن يكون نزل إصدار جديد من الموقع. حدّث الصفحة، وبياناتك محفوظة.</p>
        <button onClick={() => window.location.reload()}
          className="px-4 py-2.5 rounded-xl text-sm font-bold text-white" style={{ background: '#6B21A8' }}>
          تحديث الصفحة
        </button>
      </div>
    )
  }
}
