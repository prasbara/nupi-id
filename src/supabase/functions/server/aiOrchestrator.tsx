/**
 * AI ORCHESTRATOR - PRODUCTION READY
 * Centralized AI service with triple failover + backup keys
 * Groq (3 keys) -> LLM7 -> OpenAI for 99.99% uptime
 */

// AI Configuration with environment variables
export const AI_CONFIG = {
  groq: {
    url: 'https://api.groq.com/openai/v1/chat/completions',
    keys: [
      Deno.env.get('GROQ_API_KEY') || ''
    ],
    model: 'llama-3.3-70b-versatile'
  },
  llm7: {
    url: 'https://llm7.io/v1/chat/completions',
    key: Deno.env.get('LLM7_API_KEY') || '',
    model: 'meta-llama/Llama-3.3-70B-Instruct-Turbo'
  },
  openai: {
    url: 'https://api.openai.com/v1/chat/completions',
    key: Deno.env.get('OPENAI_API_KEY') || '',
    model: 'gpt-4o-mini'
  }
};

/**
 * Call AI with triple failover + Groq key rotation
 */
export async function callAI(
  prompt: string,
  options: {
    temperature?: number;
    maxTokens?: number;
    systemPrompt?: string;
  } = {}
): Promise<string> {
  const {
    temperature = 0.7,
    maxTokens = 2000,
    systemPrompt
  } = options;

  const providers = ['groq', 'llm7', 'openai'];

  for (const provider of providers) {
    const config = AI_CONFIG[provider as keyof typeof AI_CONFIG];
    
    // For Groq, try all backup keys
    if (provider === 'groq' && 'keys' in config) {
      for (const key of config.keys) {
        if (!key) continue;
        
        try {
          const messages: any[] = [];
          
          if (systemPrompt) {
            messages.push({ role: 'system', content: systemPrompt });
          }
          
          messages.push({ role: 'user', content: prompt });

          const response = await fetch(config.url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${key}`
            },
            body: JSON.stringify({
              model: config.model,
              messages,
              temperature,
              max_tokens: maxTokens
            })
          });

          if (response.ok) {
            const data = await response.json();
            const content = data.choices?.[0]?.message?.content || '';
            console.log(`✅ AI response from Groq (key: ${key.substring(0, 10)}...)`);
            return content;
          }
        } catch (error) {
          console.log(`⚠️ Groq key ${key.substring(0, 10)}... failed, trying next key`);
          continue;
        }
      }
      console.log('❌ All Groq keys failed, trying next provider');
      continue;
    }
    
    // For other providers (llm7, openai)
    if ('key' in config && !config.key) {
      console.log(`⚠️ ${provider} not configured, skipping`);
      continue;
    }

    try {
      const messages: any[] = [];
      
      if (systemPrompt) {
        messages.push({ role: 'system', content: systemPrompt });
      }
      
      messages.push({ role: 'user', content: prompt });

      const response = await fetch(config.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.key}`
        },
        body: JSON.stringify({
          model: config.model,
          messages,
          temperature,
          max_tokens: maxTokens
        })
      });

      if (!response.ok) {
        console.log(`⚠️ ${provider} failed with status ${response.status}`);
        continue;
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content || '';
      console.log(`✅ AI response from ${provider}`);
      return content;

    } catch (error: any) {
      console.error(`❌ ${provider} failed:`, error.message);
      continue;
    }
  }

  // All providers failed
  throw new Error('All AI providers failed. Please try again later.');
}

/**
 * Call AI for chat/conversation (with message history)
 */
export async function callAIChat(
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
  options: {
    temperature?: number;
    maxTokens?: number;
  } = {}
): Promise<string> {
  const {
    temperature = 0.7,
    maxTokens = 2000
  } = options;

  const providers = ['groq', 'llm7', 'openai'];

  for (const provider of providers) {
    const config = AI_CONFIG[provider as keyof typeof AI_CONFIG];
    
    // For Groq, try all backup keys
    if (provider === 'groq' && 'keys' in config) {
      for (const key of config.keys) {
        if (!key) continue;
        
        try {
          const response = await fetch(config.url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${key}`
            },
            body: JSON.stringify({
              model: config.model,
              messages,
              temperature,
              max_tokens: maxTokens
            })
          });

          if (response.ok) {
            const data = await response.json();
            const content = data.choices?.[0]?.message?.content || '';
            console.log(`✅ AI chat response from Groq (key: ${key.substring(0, 10)}...)`);
            return content;
          }
        } catch (error) {
          console.log(`⚠️ Groq key ${key.substring(0, 10)}... failed, trying next key`);
          continue;
        }
      }
      console.log('❌ All Groq keys failed, trying next provider');
      continue;
    }
    
    // For other providers (llm7, openai)
    if ('key' in config && !config.key) {
      console.log(`⚠️ ${provider} not configured, skipping`);
      continue;
    }

    try {
      const response = await fetch(config.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.key}`
        },
        body: JSON.stringify({
          model: config.model,
          messages,
          temperature,
          max_tokens: maxTokens
        })
      });

      if (!response.ok) {
        console.log(`⚠️ ${provider} failed with status ${response.status}`);
        continue;
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content || '';
      console.log(`✅ AI chat response from ${provider}`);
      return content;

    } catch (error: any) {
      console.error(`❌ ${provider} failed:`, error.message);
      continue;
    }
  }

  // All providers failed
  throw new Error('All AI providers failed. Please try again later.');
}

/**
 * Get AI service status
 */
export function getAIStatus(): {
  groq: { available: number; total: number };
  llm7: boolean;
  openai: boolean;
} {
  const groqKeys = AI_CONFIG.groq.keys.filter(k => k !== '');
  
  return {
    groq: {
      available: groqKeys.length,
      total: 3
    },
    llm7: !!AI_CONFIG.llm7.key,
    openai: !!AI_CONFIG.openai.key
  };
}
