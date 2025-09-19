// API endpoint for generating conversation titles using LLM
import type { NextApiRequest, NextApiResponse } from 'next'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const { messages } = req.body

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ 
        success: false, 
        error: 'Invalid messages format - expected array' 
      })
    }

    console.log('Generating title for conversation with', messages.length, 'messages')

    // Create a focused prompt for title generation
    const titlePrompt = `You are a conversation title generator. Your job is to create short, descriptive titles for chat conversations based on the first few messages.

RULES:
1. Keep titles SHORT (2-6 words maximum)
2. Focus on the MAIN TOPIC or REQUEST
3. Be SPECIFIC and DESCRIPTIVE
4. NO generic words like "chat", "conversation", "help"
5. Use TITLE CASE (First Letter Capitalized)
6. If it's about coding/tech, mention the technology
7. If it's about a person (@mention), include their name
8. If it's about data/reports, mention the type

EXAMPLES:
- "React Component Help" (not "Help with React")
- "Timesheet Analysis - John" (not "Data request")
- "Python API Tutorial" (not "Coding help")
- "Dashboard Design Ideas" (not "UI assistance")

Conversation messages:
${messages.map((msg, i) => `${i + 1}. ${msg.role.toUpperCase()}: ${msg.content}`).join('\n')}

Generate a title (2-6 words only, no quotes, no explanation):`;

    // Call the chat API with the title generation prompt
    const response = await fetch(`${req.headers.origin || 'http://localhost:3000'}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messages: [
          {
            role: 'user',
            content: titlePrompt
          }
        ]
      }),
    })

    const data = await response.json()
    
    if (data.success && data.message) {
      // Clean up the title
      let title = data.message.trim()
      
      // Remove quotes if present
      title = title.replace(/^["']|["']$/g, '')
      
      // Remove any trailing punctuation
      title = title.replace(/[.!?]+$/, '')
      
      // Limit length
      if (title.length > 50) {
        title = title.substring(0, 47) + '...'
      }
      
      // Fallback if title is too generic or empty
      if (!title || title.toLowerCase().includes('new chat') || title.length < 3) {
        title = generateFallbackTitle(messages)
      }

      console.log('Generated title:', title)

      res.status(200).json({
        success: true,
        title: title
      })
    } else {
      console.error('Chat API returned error:', data.error)
      res.status(500).json({
        success: false,
        error: 'Failed to generate title',
        fallbackTitle: generateFallbackTitle(messages)
      })
    }

  } catch (error: any) {
    console.error('Title generation error:', error)
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      details: error.message || error,
    })
  }
}

function generateFallbackTitle(messages: Array<{role: 'user' | 'assistant', content: string}>): string {
  const firstUserMessage = messages.find(m => m.role === 'user')
  
  if (firstUserMessage) {
    const content = firstUserMessage.content.trim()
    
    // Extract key words for better titles
    const words = content
      .replace(/[^\w\s@]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 2)
      .slice(0, 4)
    
    if (words.length > 0) {
      return words.map(word => 
        word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
      ).join(' ')
    }
    
    return content.length > 30 
      ? content.substring(0, 30) + '...'
      : content
  }
  
  return 'New Chat'
}
