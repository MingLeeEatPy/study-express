import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode; onReset?: () => void }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || '页面渲染出现异常' };
  }

  componentDidCatch(error: Error) {
    console.error('[TomatoTrain ErrorBoundary]', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="glass-card rounded-3xl p-8 max-w-lg mx-auto my-8 text-center space-y-3">
          <div className="text-3xl">🛠️</div>
          <h3 className="text-base font-bold text-[#1F2A2E]">这个页面遇到了异常数据</h3>
          <p className="text-xs text-[#6B777D] break-all">{this.state.message}</p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              this.props.onReset?.();
            }}
            className="px-5 py-2 rounded-xl bg-[#E85D4A] text-white text-xs font-bold cursor-pointer"
          >
            返回专注工作台
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
