import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';

class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (this.state.error) return (
      <div style={{ padding: 40, fontFamily: 'monospace' }}>
        <h2 style={{ color: 'red', marginBottom: 16 }}>Erreur de rendu React</h2>
        <pre style={{ background: '#f5f5f5', padding: 20, overflow: 'auto', fontSize: 13 }}>
          {this.state.error.toString()}
          {'\n\n'}
          {this.state.error.stack}
        </pre>
      </div>
    );
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
