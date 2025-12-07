/**
 * AI Configuration Manager
 * Handles API keys, provider settings, model selection
 */

export type AIProvider = 'groq' | 'llm7' | 'openai';

export interface ModelHealth {
  isHealthy: boolean;
  lastError: Date | null;
  consecutiveErrors: number;
}

export interface ProviderConfig {
  enabled: boolean;
  apiKey: string;
  models: string[];
  maxTokens: number;
  temperature: number;
}

export interface AIConfigData {
  groq: ProviderConfig;
  llm7: ProviderConfig;
  openai: ProviderConfig;
  defaultProvider: AIProvider;
  localFallbackEnabled: boolean;
}

class AIConfig {
  public config: AIConfigData;
  private readonly STORAGE_KEY = 'nupi_ai_config';

  constructor() {
    this.config = this.loadConfig();
    this.validateConfig();
  }

  /**
   * Load config from localStorage or use defaults
   */
  private loadConfig(): AIConfigData {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (error) {
      console.warn('Failed to load AI config from localStorage');
    }

    return this.getDefaultConfig();
  }

  /**
   * Get default configuration
   */
  private getDefaultConfig(): AIConfigData {
    return {
      groq: {
        enabled: true,
        apiKey: this.getEnvKey('GROQ_API_KEY') || '',
        models: [
          'llama-3.3-70b-versatile',
          'llama-3.1-70b-versatile',
          'mixtral-8x7b-32768',
          'gemma2-9b-it'
        ],
        maxTokens: 1500,
        temperature: 0.5
      },
      llm7: {
        enabled: false, // Disabled by default due to connection issues
        apiKey: this.getEnvKey('LLM7_API_KEY') || '',
        models: [
          'gpt-4o-mini',
          'gpt-3.5-turbo',
          'claude-3-haiku-20240307'
        ],
        maxTokens: 1500,
        temperature: 0.5
      },
      openai: {
        enabled: false, // Disabled by default (dummy key)
        apiKey: this.getEnvKey('OPENAI_API_KEY') || '',
        models: [
          'gpt-4o-mini',
          'gpt-3.5-turbo'
        ],
        maxTokens: 1500,
        temperature: 0.5
      },
      defaultProvider: 'groq',
      localFallbackEnabled: true
    };
  }

  /**
   * Get API key from environment variable
   */
  private getEnvKey(name: string): string | undefined {
    // Try multiple sources
    if (typeof process !== 'undefined' && process.env) {
      return process.env[name];
    }
    if (typeof import.meta !== 'undefined' && import.meta.env) {
      return (import.meta.env as any)[name];
    }
    return undefined;
  }

  /**
   * Validate configuration
   */
  private validateConfig() {
    // Check if OpenAI key is dummy
    if (this.config.openai.apiKey.startsWith('sk-5678') || 
        this.config.openai.apiKey.startsWith('sk-proj-') && this.config.openai.apiKey.length < 20) {
      console.warn('⚠️ OpenAI API key appears to be dummy/invalid - disabling OpenAI provider');
      this.config.openai.enabled = false;
    }

    // Validate at least one provider is enabled
    const hasEnabledProvider = this.config.groq.enabled || 
                                this.config.llm7.enabled || 
                                this.config.openai.enabled;
    
    if (!hasEnabledProvider) {
      console.warn('⚠️ No AI providers enabled - enabling local fallback');
      this.config.localFallbackEnabled = true;
    }

    console.log('✅ AI Config validated:', {
      groq: this.config.groq.enabled ? '✓' : '✗',
      llm7: this.config.llm7.enabled ? '✓' : '✗',
      openai: this.config.openai.enabled ? '✓' : '✗',
      localFallback: this.config.localFallbackEnabled ? '✓' : '✗'
    });

    // Log helpful startup message
    console.log(`
╔════════════════════════════════════════════════════════════╗
║              NUPI.ID AI ORCHESTRATOR v2.0                  ║
╠════════════════════════════════════════════════════════════╣
║  Providers Status:                                         ║
║  • Groq (Primary):    ${this.config.groq.enabled ? '✅ ENABLED ' : '❌ DISABLED'}                          ║
║  • LLM7 (Secondary):  ${this.config.llm7.enabled ? '✅ ENABLED ' : '⚠️  DISABLED (default)'}               ║
║  • OpenAI (Tertiary): ${this.config.openai.enabled ? '✅ ENABLED ' : '⚠️  DISABLED (default)'}               ║
║  • Local Fallback:    ${this.config.localFallbackEnabled ? '✅ ENABLED ' : '❌ DISABLED'}                          ║
║                                                            ║
║  Features:                                                 ║
║  ✅ Auto-failover (4-tier)                                 ║
║  ✅ Quota monitoring                                       ║
║  ✅ Error handling                                         ║
║  ✅ Health tracking                                        ║
║  ✅ Offline support                                        ║
║                                                            ║
║  To manage providers: Settings → AI Settings               ║
╚════════════════════════════════════════════════════════════╝
    `.trim());
  }

  /**
   * Check if provider is enabled and has valid key
   */
  isProviderEnabled(provider: AIProvider): boolean {
    const providerConfig = this.config[provider];
    return providerConfig.enabled && providerConfig.apiKey.length > 10;
  }

  /**
   * Update provider configuration
   */
  updateProvider(provider: AIProvider, updates: Partial<ProviderConfig>) {
    this.config[provider] = {
      ...this.config[provider],
      ...updates
    };
    this.saveConfig();
    this.validateConfig();
  }

  /**
   * Toggle provider on/off
   */
  toggleProvider(provider: AIProvider, enabled: boolean) {
    this.config[provider].enabled = enabled;
    this.saveConfig();
  }

  /**
   * Update API key
   */
  updateApiKey(provider: AIProvider, apiKey: string) {
    this.config[provider].apiKey = apiKey;
    this.saveConfig();
    this.validateConfig();
  }

  /**
   * Save config to localStorage
   */
  private saveConfig() {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.config));
      console.log('✅ AI config saved');
    } catch (error) {
      console.error('❌ Failed to save AI config:', error);
    }
  }

  /**
   * Reset to defaults
   */
  resetToDefaults() {
    this.config = this.getDefaultConfig();
    this.saveConfig();
  }

  /**
   * Export config
   */
  exportConfig(): string {
    return JSON.stringify(this.config, null, 2);
  }

  /**
   * Import config
   */
  importConfig(configJson: string) {
    try {
      const imported = JSON.parse(configJson);
      this.config = { ...this.getDefaultConfig(), ...imported };
      this.saveConfig();
      this.validateConfig();
      return true;
    } catch (error) {
      console.error('Failed to import config:', error);
      return false;
    }
  }

  /**
   * Get provider stats
   */
  getProviderStats() {
    return {
      groq: {
        enabled: this.config.groq.enabled,
        hasKey: this.config.groq.apiKey.length > 10,
        modelCount: this.config.groq.models.length
      },
      llm7: {
        enabled: this.config.llm7.enabled,
        hasKey: this.config.llm7.apiKey.length > 10,
        modelCount: this.config.llm7.models.length
      },
      openai: {
        enabled: this.config.openai.enabled,
        hasKey: this.config.openai.apiKey.length > 10,
        modelCount: this.config.openai.models.length
      }
    };
  }
}

// Singleton instance
export const aiConfig = new AIConfig();