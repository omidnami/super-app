import { Component, Fragment, type ReactNode } from 'react'

interface State {
  hasError: boolean
  generation: number
}

export class AppErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, State> {
  override state: State = { hasError: false, generation: 0 }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  override componentDidUpdate(previousProps: { resetKey?: string }) {
    if (previousProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState((current) => ({ hasError: false, generation: current.generation + 1 }))
    }
  }

  private reset = () => {
    this.setState((current) => ({ hasError: false, generation: current.generation + 1 }))
  }

  override render() {
    if (!this.state.hasError) {
      return <Fragment key={this.state.generation}>{this.props.children}</Fragment>
    }
    return (
      <main
        role="alert"
        className="app-error-boundary"
        style={{ padding: 24, textAlign: 'center' }}
      >
        <h1>برنامه با خطا روبه‌رو شد</h1>
        <p>داده‌های محلی شما پاک نشده‌اند. دوباره تلاش کنید یا بین بخش‌های سوپرآپ جابه‌جا شوید.</p>
        <button type="button" className="ui-button" onClick={this.reset}>
          تلاش دوباره
        </button>
      </main>
    )
  }
}
