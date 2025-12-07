/**
 * NUPI.ID AI ORCHESTRATOR
 * Central AI routing system with auto-failover & local fallback
 */

import { groq, llm7, openai } from './groqClient';
import { aiConfig, AIProvider, ModelHealth } from './aiConfig';
import { localModelFallback } from './localModelFallback';
import { quotaMonitor } from './quotaMonitor';

export interface OrchestratorRequest {
  module: 'finance' | 'inventory' | 'legalitas' | 'assistant' | 'document' | 'trend' | 'socialmedia' | 'inventorymate';
  prompt: string;
  data?: any;
  preferLocal?: boolean;
  maxTokens?: number;
  temperature?: number;
}

export interface OrchestratorResponse {
  result: string;
  module: string;
  source: 'groq' | 'llm7' | 'openai' | 'local' | 'rule-based';
  model: string;
  fallbackUsed: boolean;
  metadata: {
    latencyMs: number;
    tokensUsed: number;
    provider: string;
    retries: number;
  };
}

export class AIOrchestrator {
  private static MAX_RETRIES = 3;
  private static TIMEOUT_MS = 8000;
  private static providerHealth: Map<string, ModelHealth> = new Map();

  /**
   * Main orchestration function
   */
  static async process(request: OrchestratorRequest): Promise<OrchestratorResponse> {
    const startTime = Date.now();
    console.log(`🎯 Orchestrator: Processing ${request.module} request`);

    // Check if forced local
    if (request.preferLocal) {
      console.log('🏠 Forced local model');
      return await this.useLocalModel(request, startTime);
    }

    // Get provider priority list
    const providers = this.getProviderPriority(request);

    // Try each provider with fallback
    for (const provider of providers) {
      try {
        console.log(`🔄 Trying provider: ${provider}`);
        const response = await this.callProvider(provider, request);
        
        const latency = Date.now() - startTime;
        
        // Success
        quotaMonitor.recordSuccess(provider, latency);
        
        return {
          result: response.content,
          module: request.module,
          source: provider as any,
          model: response.model,
          fallbackUsed: provider !== 'groq',
          metadata: {
            latencyMs: latency,
            tokensUsed: response.tokensUsed || 0,
            provider: provider,
            retries: 0
          }
        };
        
      } catch (error: any) {
        console.error(`❌ Provider ${provider} failed:`, error.message);
        quotaMonitor.recordError(provider, error);
        
        // Mark provider as unhealthy
        this.markProviderUnhealthy(provider);
        
        // Continue to next provider
        continue;
      }
    }

    // All providers failed - use local fallback
    console.warn('⚠️ All cloud providers failed - using local fallback');
    return await this.useLocalModel(request, startTime);
  }

  /**
   * Get provider priority based on health & quota
   */
  private static getProviderPriority(request: OrchestratorRequest): AIProvider[] {
    const allProviders: AIProvider[] = ['groq', 'llm7', 'openai'];
    
    // Filter enabled providers
    const enabledProviders = allProviders.filter(p => aiConfig.isProviderEnabled(p));
    
    // Sort by health score
    const sortedProviders = enabledProviders.sort((a, b) => {
      const healthA = this.getProviderHealthScore(a);
      const healthB = this.getProviderHealthScore(b);
      return healthB - healthA;
    });
    
    console.log('📊 Provider priority:', sortedProviders);
    return sortedProviders;
  }

  /**
   * Get health score for provider (0-100)
   */
  private static getProviderHealthScore(provider: AIProvider): number {
    const health = quotaMonitor.getHealth(provider);
    
    if (!health.isHealthy) return 0;
    
    // Score based on quota, error rate, latency
    let score = 100;
    
    // Penalize low quota
    if (health.quotaRemaining < 10) score -= 50;
    else if (health.quotaRemaining < 30) score -= 30;
    else if (health.quotaRemaining < 50) score -= 10;
    
    // Penalize high error rate
    if (health.errorRate > 50) score -= 40;
    else if (health.errorRate > 20) score -= 20;
    else if (health.errorRate > 10) score -= 10;
    
    // Penalize slow latency
    if (health.avgLatencyMs > 5000) score -= 30;
    else if (health.avgLatencyMs > 3000) score -= 15;
    else if (health.avgLatencyMs > 1500) score -= 5;
    
    return Math.max(0, score);
  }

  /**
   * Call specific provider with timeout & retry
   */
  private static async callProvider(
    provider: AIProvider,
    request: OrchestratorRequest
  ): Promise<{ content: string; model: string; tokensUsed: number }> {
    
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Timeout')), this.TIMEOUT_MS);
    });

    const callPromise = (async () => {
      switch (provider) {
        case 'groq':
          return await this.callGroq(request);
        case 'llm7':
          return await this.callLLM7(request);
        case 'openai':
          return await this.callOpenAI(request);
        default:
          throw new Error(`Unknown provider: ${provider}`);
      }
    })();

    return await Promise.race([callPromise, timeoutPromise]);
  }

  /**
   * Call Groq API
   */
  private static async callGroq(request: OrchestratorRequest) {
    const models = aiConfig.config.groq.models;
    
    for (const model of models) {
      try {
        const response = await groq.chat.completions.create({
          model: model,
          messages: [{ role: 'user', content: request.prompt }],
          temperature: request.temperature || 0.5,
          max_tokens: request.maxTokens || 1500,
        });

        return {
          content: response.choices[0].message.content || 'No response',
          model: model,
          tokensUsed: response.usage?.total_tokens || 0
        };
      } catch (error: any) {
        console.error(`Groq model ${model} failed:`, error.message);
        continue;
      }
    }
    
    throw new Error('All Groq models failed');
  }

  /**
   * Call LLM7 API
   */
  private static async callLLM7(request: OrchestratorRequest) {
    const models = aiConfig.config.llm7.models;
    
    for (const model of models) {
      try {
        const response = await llm7.chat.completions.create({
          model: model,
          messages: [{ role: 'user', content: request.prompt }],
          temperature: request.temperature || 0.5,
          max_tokens: request.maxTokens || 1500,
        });

        return {
          content: response.choices[0].message.content || 'No response',
          model: model,
          tokensUsed: response.usage?.total_tokens || 0
        };
      } catch (error: any) {
        console.error(`LLM7 model ${model} failed:`, error.message);
        
        // If connection error, skip remaining models
        if (error.message && (
          error.message.includes('Connection') ||
          error.message.includes('ECONNREFUSED') ||
          error.message.includes('network') ||
          error.message.includes('fetch')
        )) {
          console.warn('⚠️ LLM7 connection error - skipping remaining models');
          break;
        }
        
        continue;
      }
    }
    
    throw new Error('All LLM7 models failed or connection unavailable');
  }

  /**
   * Call OpenAI API
   */
  private static async callOpenAI(request: OrchestratorRequest) {
    // Check if OpenAI key is valid (not dummy)
    if (!aiConfig.isProviderEnabled('openai')) {
      throw new Error('OpenAI not configured');
    }

    const models = aiConfig.config.openai.models;
    
    for (const model of models) {
      try {
        const response = await openai.chat.completions.create({
          model: model,
          messages: [{ role: 'user', content: request.prompt }],
          temperature: request.temperature || 0.5,
          max_tokens: request.maxTokens || 1500,
        });

        return {
          content: response.choices[0].message.content || 'No response',
          model: model,
          tokensUsed: response.usage?.total_tokens || 0
        };
      } catch (error: any) {
        console.error(`OpenAI model ${model} failed:`, error.message);
        continue;
      }
    }
    
    throw new Error('All OpenAI models failed');
  }

  /**
   * Use local model fallback
   */
  private static async useLocalModel(
    request: OrchestratorRequest,
    startTime: number
  ): Promise<OrchestratorResponse> {
    try {
      console.log('🏠 Using local model fallback');
      
      const result = await localModelFallback.process({
        module: request.module,
        prompt: request.prompt,
        data: request.data
      });

      const latency = Date.now() - startTime;

      return {
        result: result.content,
        module: request.module,
        source: result.engine === 'webllm' ? 'local' : 'rule-based',
        model: result.model,
        fallbackUsed: true,
        metadata: {
          latencyMs: latency,
          tokensUsed: 0,
          provider: 'local',
          retries: 0
        }
      };
    } catch (error) {
      console.error('❌ Local model also failed:', error);
      
      // Ultimate fallback - return safe error message
      return {
        result: 'Maaf, sistem AI sedang dalam pemeliharaan. Silakan coba lagi nanti atau gunakan fitur analisis otomatis.',
        module: request.module,
        source: 'rule-based',
        model: 'none',
        fallbackUsed: true,
        metadata: {
          latencyMs: Date.now() - startTime,
          tokensUsed: 0,
          provider: 'none',
          retries: 0
        }
      };
    }
  }

  /**
   * Mark provider as unhealthy
   */
  private static markProviderUnhealthy(provider: string) {
    const health = this.providerHealth.get(provider) || {
      isHealthy: true,
      lastError: null,
      consecutiveErrors: 0
    };

    health.isHealthy = false;
    health.consecutiveErrors += 1;
    health.lastError = new Date();

    this.providerHealth.set(provider, health);

    // Auto-recover after 5 minutes
    setTimeout(() => {
      const currentHealth = this.providerHealth.get(provider);
      if (currentHealth) {
        currentHealth.isHealthy = true;
        currentHealth.consecutiveErrors = 0;
        this.providerHealth.set(provider, currentHealth);
        console.log(`✅ Provider ${provider} marked as healthy again`);
      }
    }, 5 * 60 * 1000);
  }

  /**
   * Get orchestrator status
   */
  static getStatus() {
    return {
      providers: {
        groq: {
          enabled: aiConfig.isProviderEnabled('groq'),
          health: quotaMonitor.getHealth('groq')
        },
        llm7: {
          enabled: aiConfig.isProviderEnabled('llm7'),
          health: quotaMonitor.getHealth('llm7')
        },
        openai: {
          enabled: aiConfig.isProviderEnabled('openai'),
          health: quotaMonitor.getHealth('openai')
        }
      },
      localModel: {
        available: localModelFallback.isAvailable(),
        engine: localModelFallback.getEngine()
      }
    };
  }
}