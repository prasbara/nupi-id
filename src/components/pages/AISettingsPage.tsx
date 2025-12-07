import { useState, useEffect } from 'react';
import { Settings, Key, Activity, AlertCircle, CheckCircle, XCircle, TestTube, Download, RefreshCw } from 'lucide-react';
import { aiConfig, AIProvider } from '../../utils/aiConfig';
import { quotaMonitor, ProviderHealth } from '../../utils/quotaMonitor';
import { AITester, runQuickTest } from '../../utils/aiTester';
import { AIOrchestrator } from '../../utils/aiOrchestrator';
import { toast } from 'sonner';

export function AISettingsPage() {
  const [providerHealth, setProviderHealth] = useState<Record<string, ProviderHealth>>({});
  const [isTestingRunning, setIsTestingRunning] = useState(false);
  const [testResults, setTestResults] = useState<any>(null);
  const [alerts, setAlerts] = useState<any[]>([]);

  useEffect(() => {
    loadHealth();
    const interval = setInterval(loadHealth, 10000); // Update every 10s
    return () => clearInterval(interval);
  }, []);

  const loadHealth = () => {
    const health = quotaMonitor.getAllHealth();
    setProviderHealth(health);
    const currentAlerts = quotaMonitor.getAlerts();
    setAlerts(currentAlerts);
  };

  const handleToggleProvider = (provider: AIProvider) => {
    const newState = !aiConfig.config[provider].enabled;
    aiConfig.toggleProvider(provider, newState);
    toast.success(`${provider.toUpperCase()} ${newState ? 'enabled' : 'disabled'}`);
    loadHealth();
  };

  const handleUpdateApiKey = (provider: AIProvider, newKey: string) => {
    if (!newKey || newKey.length < 10) {
      toast.error('API key invalid (minimum 10 characters)');
      return;
    }
    aiConfig.updateApiKey(provider, newKey);
    toast.success(`${provider.toUpperCase()} API key updated`);
  };

  const handleRunTests = async () => {
    setIsTestingRunning(true);
    toast.info('Running AI tests...');
    
    try {
      const summary = await runQuickTest();
      setTestResults(summary);
      
      if (summary.passed === summary.total) {
        toast.success(`All ${summary.total} tests passed!`);
      } else {
        toast.warning(`${summary.passed}/${summary.total} tests passed`);
      }
    } catch (error) {
      toast.error('Testing failed');
    } finally {
      setIsTestingRunning(false);
    }
  };

  const handleExportLogs = () => {
    const logs = quotaMonitor.exportLogs();
    const blob = new Blob([logs], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nupi-ai-logs-${new Date().toISOString()}.json`;
    a.click();
    toast.success('Logs exported');
  };

  const handleClearLogs = () => {
    quotaMonitor.clearLogs();
    loadHealth();
    toast.success('Logs cleared');
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'healthy':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'degraded':
        return <AlertCircle className="w-5 h-5 text-yellow-500" />;
      case 'down':
        return <XCircle className="w-5 h-5 text-red-500" />;
      default:
        return <AlertCircle className="w-5 h-5 text-gray-400" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'degraded':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'down':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Settings className="w-8 h-8 text-purple-600" />
          <div>
            <h1>AI Settings & Monitoring</h1>
            <p className="text-gray-600">Manage AI providers, monitor quota, and run tests</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleRunTests}
            disabled={isTestingRunning}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
          >
            {isTestingRunning ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                Testing...
              </>
            ) : (
              <>
                <TestTube className="w-4 h-4" />
                Run Tests
              </>
            )}
          </button>
          <button
            onClick={handleExportLogs}
            className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            Export Logs
          </button>
        </div>
      </div>

      {/* Alerts */}
      {alerts.length > 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-yellow-600 mt-0.5" />
            <div className="flex-1">
              <h3 className="font-semibold text-yellow-900">Alerts</h3>
              <ul className="mt-2 space-y-1">
                {alerts.map((alert, idx) => (
                  <li key={idx} className="text-sm text-yellow-800">
                    <strong>{alert.provider}:</strong> {alert.message}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Info Banner */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <Activity className="w-5 h-5 text-blue-600 mt-0.5" />
          <div className="flex-1">
            <h3 className="font-semibold text-blue-900">Default Configuration</h3>
            <p className="text-sm text-blue-800 mt-1">
              • <strong>Groq:</strong> Enabled (Primary provider - free tier, fast, reliable)<br />
              • <strong>LLM7:</strong> Disabled by default (requires valid API key)<br />
              • <strong>OpenAI:</strong> Disabled by default (requires valid API key)<br />
              • <strong>Local Fallback:</strong> Always enabled (works offline)
            </p>
            <p className="text-sm text-blue-700 mt-2">
              💡 Tip: You can enable LLM7 or OpenAI by adding valid API keys below and toggling them on.
            </p>
          </div>
        </div>
      </div>

      {/* Provider Cards */}
      <div className="grid gap-6 md:grid-cols-3">
        {(['groq', 'llm7', 'openai'] as AIProvider[]).map(provider => {
          const config = aiConfig.config[provider];
          const health = providerHealth[provider];
          
          return (
            <div key={provider} className="bg-white border border-gray-200 rounded-lg p-6 space-y-4">
              {/* Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {getStatusIcon(health?.status || 'unknown')}
                  <div>
                    <h3 className="font-semibold capitalize">{provider}</h3>
                    <span className={`text-xs px-2 py-1 rounded-full ${getStatusColor(health?.status || 'unknown')}`}>
                      {health?.status || 'unknown'}
                    </span>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.enabled}
                    onChange={() => handleToggleProvider(provider)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>

              {/* Stats */}
              {health && (
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Quota Remaining</span>
                    <span className={`font-semibold ${health.quotaRemaining < 20 ? 'text-red-600' : 'text-green-600'}`}>
                      {health.quotaRemaining}%
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full transition-all ${
                        health.quotaRemaining < 20 ? 'bg-red-500' : 'bg-green-500'
                      }`}
                      style={{ width: `${health.quotaRemaining}%` }}
                    />
                  </div>

                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Error Rate</span>
                    <span className={`font-semibold ${health.errorRate > 20 ? 'text-red-600' : 'text-green-600'}`}>
                      {health.errorRate.toFixed(1)}%
                    </span>
                  </div>

                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Avg Latency</span>
                    <span className="font-semibold">{health.avgLatencyMs}ms</span>
                  </div>

                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Total Requests</span>
                    <span className="font-semibold">{health.totalRequests}</span>
                  </div>
                </div>
              )}

              {/* API Key */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <Key className="w-4 h-4 inline mr-1" />
                  API Key
                </label>
                <input
                  type="password"
                  value={config.apiKey}
                  onChange={(e) => handleUpdateApiKey(provider, e.target.value)}
                  placeholder={`Enter ${provider} API key`}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Test Results */}
      {testResults && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Activity className="w-5 h-5" />
            Test Results
          </h2>
          
          <div className="grid grid-cols-4 gap-4 mb-6">
            <div className="text-center">
              <div className="text-3xl font-bold text-blue-600">{testResults.total}</div>
              <div className="text-sm text-gray-600">Total Tests</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-green-600">{testResults.passed}</div>
              <div className="text-sm text-gray-600">Passed</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-red-600">{testResults.failed}</div>
              <div className="text-sm text-gray-600">Failed</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-purple-600">{testResults.passRate}</div>
              <div className="text-sm text-gray-600">Pass Rate</div>
            </div>
          </div>

          <div className="space-y-2">
            {testResults.results.map((result: any, idx: number) => (
              <div
                key={idx}
                className={`flex items-center justify-between p-3 rounded-lg ${
                  result.passed ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'
                }`}
              >
                <div className="flex items-center gap-3">
                  {result.passed ? (
                    <CheckCircle className="w-5 h-5 text-green-600" />
                  ) : (
                    <XCircle className="w-5 h-5 text-red-600" />
                  )}
                  <span className="font-medium">{result.test}</span>
                </div>
                <div className="flex items-center gap-4 text-sm">
                  {result.provider && (
                    <span className="text-gray-600">Provider: {result.provider}</span>
                  )}
                  {result.latencyMs && (
                    <span className="text-gray-600">{result.latencyMs}ms</span>
                  )}
                  {result.error && (
                    <span className="text-red-600">{result.error}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-2">
        <button
          onClick={() => {
            aiConfig.resetToDefaults();
            loadHealth();
            toast.success('Settings reset to defaults');
          }}
          className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
        >
          Reset to Defaults
        </button>
        <button
          onClick={handleClearLogs}
          className="px-4 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200"
        >
          Clear Logs
        </button>
      </div>
    </div>
  );
}