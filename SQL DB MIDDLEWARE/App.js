import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';

function App() {
  // Theme state
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('darkMode');
    return saved ? JSON.parse(saved) : false;
  });

  // DB credentials state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [database, setDatabase] = useState('');
  
  // Available databases state
  const [availableDatabases, setAvailableDatabases] = useState([]);
  const [fetchingDatabases, setFetchingDatabases] = useState(false);
  const [databasesFetched, setDatabasesFetched] = useState(false);
  const [dbFetchError, setDbFetchError] = useState(null);

  // Connection and query states
  const [connected, setConnected] = useState(false);
  const [dbSummary, setDbSummary] = useState(null);
  const [query, setQuery] = useState('');
  const [response, setResponse] = useState(null);
  const [loading, setLoading] = useState(false);
  const [connectLoading, setConnectLoading] = useState(false);
  const [connectError, setConnectError] = useState(null);

  // History state
  const [history, setHistory] = useState(() => {
    const saved = localStorage.getItem('queryHistory');
    return saved ? JSON.parse(saved) : [];
  });
  const [showHistory, setShowHistory] = useState(false);

  // Notification state
  const [notification, setNotification] = useState(null);

  // Save dark mode preference
  useEffect(() => {
    localStorage.setItem('darkMode', JSON.stringify(darkMode));
  }, [darkMode]);

  // Save history to localStorage
  useEffect(() => {
    localStorage.setItem('queryHistory', JSON.stringify(history));
  }, [history]);

  // Show notification
  const showNotification = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  };

  // Fetch available databases
  const handleFetchDatabases = async () => {
    setFetchingDatabases(true);
    setDbFetchError(null);
    setAvailableDatabases([]);
    setDatabasesFetched(false);
    setDatabase('');
    try {
      const res = await axios.post('/databases', {
        username,
        password,
      });
      setAvailableDatabases(res.data.databases || []);
      setDatabasesFetched(true);
      showNotification(`Found ${res.data.databases.length} database(s)!`);
    } catch (err) {
      setDbFetchError(err.response?.data?.error || 'Failed to fetch databases. Check your credentials.');
    }
    setFetchingDatabases(false);
  };

  // Reset to credentials step
  const handleBackToCredentials = () => {
    setDatabasesFetched(false);
    setAvailableDatabases([]);
    setDatabase('');
    setDbFetchError(null);
    setConnectError(null);
  };

  // Handle DB connect and fetch summary
  const handleConnect = async () => {
    setConnectLoading(true);
    setConnectError(null);
    setDbSummary(null);
    setConnected(false);
    try {
      const res = await axios.post('/connect', {
        username,
        password,
        database,
      });
      setDbSummary(res.data);
      setConnected(true);
      showNotification(`Connected to ${database} successfully!`);
    } catch (err) {
      setConnectError(err.response?.data?.error || 'Failed to connect');
    }
    setConnectLoading(false);
  };

  // Handle disconnect
  const handleDisconnect = () => {
    setConnected(false);
    setDbSummary(null);
    setResponse(null);
    setQuery('');
    setDatabasesFetched(false);
    setAvailableDatabases([]);
    setDatabase('');
    showNotification('Disconnected from database');
  };

  // Handle NL query send
  const handleAsk = async () => {
    const riskyCommands = ['DROP', 'DELETE', 'ALTER', 'TRUNCATE', 'CREATE'];
    const isRiskyQuery = riskyCommands.some(cmd =>
      query.toUpperCase().includes(cmd)
    );

    if (isRiskyQuery) {
      const confirmed = window.confirm(
        "Warning: This query may modify or delete data.\nAre you sure you want to continue?"
      );
      if (!confirmed) return;
    }

    setLoading(true);
    try {
      const res = await axios.post('/query', {
        username,
        password,
        database,
        query,
      });
      setResponse(res.data);
      
      // Add to history
      const historyItem = {
        id: Date.now(),
        query,
        response: res.data,
        timestamp: new Date().toLocaleString(),
        database
      };
      setHistory(prev => [historyItem, ...prev.slice(0, 49)]); // Keep last 50
    } catch (err) {
      setResponse({ error: 'Error talking to backend' });
    }
    setLoading(false);
  };

  // Copy to clipboard
  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(typeof text === 'string' ? text : JSON.stringify(text, null, 2));
    showNotification('Copied to clipboard!');
  };

  // Export as JSON
  const exportAsJSON = (data, filename = 'query-result') => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotification('Exported as JSON!');
  };

  // Export as CSV
  const exportAsCSV = (data) => {
    if (!Array.isArray(data) || data.length === 0) {
      showNotification('No data to export', 'error');
      return;
    }
    const headers = Object.keys(data[0]);
    const csv = [
      headers.join(','),
      ...data.map(row => headers.map(h => JSON.stringify(row[h] ?? '')).join(','))
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'query-result.csv';
    a.click();
    URL.revokeObjectURL(url);
    showNotification('Exported as CSV!');
  };

  // Clear history
  const clearHistory = () => {
    if (window.confirm('Are you sure you want to clear all history?')) {
      setHistory([]);
      showNotification('History cleared');
    }
  };

  // Load query from history
  const loadFromHistory = (item) => {
    setQuery(item.query);
    setResponse(item.response);
    setShowHistory(false);
  };

  // Render results table
  const renderResults = (data) => {
    if (!data) return null;

    if (data.error) {
      return <div className="error-message">{data.error}</div>;
    }

    if (data.message) {
      return <div className="success-message">{data.message}</div>;
    }

    // If it's an array of objects, render as table
    if (Array.isArray(data) && data.length > 0 && typeof data[0] === 'object') {
      const columns = Object.keys(data[0]);
      return (
        <div className="table-container">
          <table className="results-table">
            <thead>
              <tr>
                {columns.map(col => <th key={col}>{col}</th>)}
              </tr>
            </thead>
            <tbody>
              {data.map((row, i) => (
                <tr key={i}>
                  {columns.map(col => (
                    <td key={col}>{row[col] !== null ? String(row[col]) : 'NULL'}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="result-stats">
            {data.length} row{data.length !== 1 ? 's' : ''} returned
          </div>
        </div>
      );
    }

    // Fallback to JSON display
    return <pre className="json-display">{JSON.stringify(data, null, 2)}</pre>;
  };

  // Example queries
  const exampleQueries = [
    "Show all tables",
    "Show all students",
    "Count total records in each table",
    "Find students with highest marks",
  ];

  return (
    <div className={`App ${darkMode ? 'dark' : 'light'}`}>
      {/* Notification */}
      {notification && (
        <div className={`notification ${notification.type}`}>
          {notification.message}
        </div>
      )}

      {/* Header */}
      <header className="app-header">
        <h1>🗄️ SQL DB MIDDLEWARE</h1>
        <div className="header-actions">
          <button 
            className="icon-btn" 
            onClick={() => setDarkMode(!darkMode)}
            title={darkMode ? 'Light Mode' : 'Dark Mode'}
          >
            {darkMode ? '☀️' : '🌙'}
          </button>
          {connected && (
            <button 
              className="icon-btn history-btn" 
              onClick={() => setShowHistory(!showHistory)}
              title="Query History"
            >
              📜 History ({history.length})
            </button>
          )}
        </div>
      </header>

      {/* Connection Form */}
      {!connected && !databasesFetched && (
        <div className="connect-form card">
          <h3>🔌 Connect to your database</h3>
          <p className="form-subtitle">Enter your credentials to see available databases</p>
          <div className="form-row">
            <input
              type="text"
              placeholder="Username"
              value={username}
              onChange={e => setUsername(e.target.value)}
              className="input-field"
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="input-field"
            />
          </div>
          <button 
            onClick={handleFetchDatabases} 
            disabled={fetchingDatabases || !username} 
            className="btn primary"
          >
            {fetchingDatabases ? '⏳ Fetching Databases...' : '📂 Show Available Databases'}
          </button>
          {dbFetchError && (
            <p className="error-message">{dbFetchError}</p>
          )}
        </div>
      )}

      {/* Database Selection */}
      {!connected && databasesFetched && (
        <div className="connect-form card database-selection">
          <button className="back-btn" onClick={handleBackToCredentials} title="Back to credentials">
            ← Back
          </button>
          <h3>📂 Select a Database</h3>
          <p className="form-subtitle">
            Logged in as <strong>{username}</strong> — {availableDatabases.length} database{availableDatabases.length !== 1 ? 's' : ''} available
          </p>
          <div className="database-list">
            {availableDatabases.map((db) => (
              <div
                key={db}
                className={`database-item ${database === db ? 'selected' : ''}`}
                onClick={() => setDatabase(db)}
              >
                <span className="db-icon">🗄️</span>
                <span className="db-name">{db}</span>
                {database === db && <span className="db-check">✓</span>}
              </div>
            ))}
          </div>
          <button 
            onClick={handleConnect} 
            disabled={connectLoading || !database} 
            className="btn primary"
          >
            {connectLoading ? '⏳ Connecting...' : `🚀 Connect to ${database || '...'}`}
          </button>
          {connectError && (
            <p className="error-message">{connectError}</p>
          )}
        </div>
      )}

      {/* Connected State */}
      {connected && (
        <div className="connected-container">
          {/* Connection Info */}
          <div className="connection-info card">
            <span className="status-badge">🟢 Connected to <strong>{database}</strong></span>
            <button onClick={handleDisconnect} className="btn secondary small">
              Disconnect
            </button>
          </div>

          {/* Database Summary */}
          {dbSummary && (
            <details className="card db-summary">
              <summary>📊 Database Schema ({Object.keys(dbSummary).length} tables)</summary>
              <table className="schema-table">
                <thead>
                  <tr>
                    <th>Table Name</th>
                    <th>Columns</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(dbSummary).map(([table, columns]) => (
                    <tr key={table}>
                      <td><strong>{table}</strong></td>
                      <td>{columns.join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}

          {/* Query Input */}
          <div className="query-section card">
            <h3>💬 Ask a Question</h3>
            <div className="query-input-container">
              <textarea
                placeholder="Ask something like: Show all students in CSE department"
                value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey && query.trim()) {
                    e.preventDefault();
                    handleAsk();
                  }
                }}
                className="query-input"
                rows={3}
              />
              <button 
                onClick={handleAsk} 
                disabled={loading || !query.trim()} 
                className="btn primary ask-btn"
              >
                {loading ? '🤔 Thinking...' : '🔍 Ask'}
              </button>
            </div>
            
            {/* Example Queries */}
            <div className="example-queries">
              <span>Try: </span>
              {exampleQueries.map((eq, i) => (
                <button 
                  key={i} 
                  className="example-chip"
                  onClick={() => setQuery(eq)}
                >
                  {eq}
                </button>
              ))}
            </div>
          </div>

          {/* Results */}
          {response && (
            <div className="result card">
              <div className="result-header">
                <h3>📋 Result</h3>
                <div className="result-actions">
                  <button 
                    className="btn small" 
                    onClick={() => copyToClipboard(response)}
                    title="Copy to clipboard"
                  >
                    📋 Copy
                  </button>
                  <button 
                    className="btn small" 
                    onClick={() => exportAsJSON(response)}
                    title="Export as JSON"
                  >
                    📥 JSON
                  </button>
                  {Array.isArray(response) && (
                    <button 
                      className="btn small" 
                      onClick={() => exportAsCSV(response)}
                      title="Export as CSV"
                    >
                      📥 CSV
                    </button>
                  )}
                  <button 
                    className="btn small secondary" 
                    onClick={() => setResponse(null)}
                    title="Clear results"
                  >
                    ✖️ Clear
                  </button>
                </div>
              </div>
              {renderResults(response)}
            </div>
          )}
        </div>
      )}

      {/* History Sidebar */}
      {showHistory && (
        <div className="history-overlay" onClick={() => setShowHistory(false)}>
          <div className="history-sidebar" onClick={e => e.stopPropagation()}>
            <div className="history-header">
              <h3>📜 Query History</h3>
              <button className="close-btn" onClick={() => setShowHistory(false)}>✖️</button>
            </div>
            {history.length === 0 ? (
              <p className="no-history">No queries yet</p>
            ) : (
              <>
                <button className="btn secondary small clear-history" onClick={clearHistory}>
                  🗑️ Clear All
                </button>
                <div className="history-list">
                  {history.map(item => (
                    <div 
                      key={item.id} 
                      className="history-item"
                      onClick={() => loadFromHistory(item)}
                    >
                      <div className="history-query">{item.query}</div>
                      <div className="history-meta">
                        <span>{item.database}</span>
                        <span>{item.timestamp}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
