// Dynamic conversation title generation using LLM
export interface TitleGenerationRequest {
  messages: Array<{
    role: 'user' | 'assistant'
    content: string
  }>
}

export class TitleGenerator {
  async generateTitle(messages: Array<{role: 'user' | 'assistant', content: string}>): Promise<string> {
    // Only generate title if we have at least 2-3 messages (user + assistant + maybe another user)
    if (messages.length < 2) {
      return 'New Chat'
    }

    // Take first few messages for context (max 4 messages to keep it focused)
    const contextMessages = messages.slice(0, 4)
    
    try {
      const response = await fetch('/api/generate-title', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: contextMessages
        }),
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const data = await response.json()
      
      if (data.success && data.title) {
        return data.title
      } else {
        console.error('Title generation failed:', data.error)
        return this.generateFallbackTitle(contextMessages)
      }
    } catch (error) {
      console.error('Error generating title:', error)
      return this.generateFallbackTitle(contextMessages)
    }
  }

  private generateFallbackTitle(messages: Array<{role: 'user' | 'assistant', content: string}>): string {
    // Fallback: use first user message (truncated)
    const firstUserMessage = messages.find(m => m.role === 'user')
    
    if (firstUserMessage) {
      const content = firstUserMessage.content.trim()
      
      // Extract key topics/keywords for better titles
      const keywords = this.extractKeywords(content)
      
      if (keywords.length > 0) {
        return keywords.slice(0, 3).join(' & ')
      }
      
      // Simple truncation as last resort
      return content.length > 40 
        ? content.substring(0, 40) + '...'
        : content
    }
    
    return 'New Chat'
  }

  private extractKeywords(text: string): string[] {
    // Simple keyword extraction
    const commonWords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
      'how', 'what', 'when', 'where', 'why', 'who', 'which', 'can', 'could', 'would', 'should',
      'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'him', 'her', 'us', 'them',
      'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did',
      'give', 'me', 'help', 'please', 'thanks', 'thank'
    ])

    const words = text.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 2 && !commonWords.has(word))
      .slice(0, 5) // Take first 5 meaningful words

    // Capitalize first letter of each word
    return words.map(word => word.charAt(0).toUpperCase() + word.slice(1))
  }

  // Check if title should be regenerated (e.g., after more context is available)
  shouldRegenerateTitle(currentTitle: string, messageCount: number): boolean {
    return (
      currentTitle === 'New Chat' && messageCount >= 4
    ) || (
      currentTitle.includes('...') && messageCount >= 6
    )
  }
}

// Singleton instance
export const titleGenerator = new TitleGenerator()
