// Query analyzer to extract structured information from user messages
import { User } from './database'

export interface QueryAnalysis {
  isDataRequest: boolean
  requestType?: 'timesheet' | 'report' | 'general'
  mentionedUser?: {
    name: string
    id?: number
  }
  timeframe?: {
    months: number
    period?: string
  }
  originalQuery: string
  structuredQuery?: {
    username_found: boolean
    username?: string
    user_id?: number
    number_of_months: number
    request_type: string
    generalized_query_response: string
  }
}

export class QueryAnalyzer {
  private users: User[]

  constructor(users: User[]) {
    this.users = users
  }

  analyzeQuery(message: string, mentionedUserIds: number[] = []): QueryAnalysis {
    const lowerMessage = message.toLowerCase()
    
    // Check if this is a data request
    const dataKeywords = [
      'report', 'timesheet', 'history', 'data', 'details', 'summary',
      'last month', 'past month', 'monthly', 'weeks', 'days',
      'show me', 'get me', 'fetch', 'retrieve', 'give me'
    ]
    
    const isDataRequest = dataKeywords.some(keyword => 
      lowerMessage.includes(keyword)
    )

    // Extract timeframe
    const timeframe = this.extractTimeframe(message)
    
    // Extract mentioned user
    const mentionedUser = this.extractMentionedUser(message, mentionedUserIds)
    
    // Determine request type
    let requestType: 'timesheet' | 'report' | 'general' = 'general'
    
    if (isDataRequest) {
      if (lowerMessage.includes('timesheet') || lowerMessage.includes('time') || lowerMessage.includes('hours')) {
        requestType = 'timesheet'
      } else if (lowerMessage.includes('report') || lowerMessage.includes('summary')) {
        requestType = 'report'
      }
    }

    // Create structured query if this is a data request
    let structuredQuery
    if (isDataRequest && mentionedUser && timeframe) {
      structuredQuery = {
        username_found: true,
        username: mentionedUser.name,
        user_id: mentionedUser.id,
        number_of_months: timeframe.months,
        request_type: requestType,
        generalized_query_response: this.generateGeneralizedResponse(message, mentionedUser.name, timeframe.months, requestType)
      }
    }

    return {
      isDataRequest,
      requestType,
      mentionedUser,
      timeframe,
      originalQuery: message,
      structuredQuery
    }
  }

  private extractTimeframe(message: string): { months: number; period?: string } | undefined {
    const lowerMessage = message.toLowerCase()
    
    // Match patterns like "last 1 month", "past 2 months", "3 months", etc.
    const monthPatterns = [
      /(?:last|past|previous)\s+(\d+)\s+months?/i,
      /(\d+)\s+months?/i,
      /(?:last|past|previous)\s+(?:one\s+)?months?/i,
      /(?:last|past|previous)\s+month/i,
      /one\s+month/i,
      /monthly/i
    ]

    for (const pattern of monthPatterns) {
      const match = message.match(pattern)
      if (match) {
        if (pattern.source.includes('monthly')) {
          return { months: 1, period: 'monthly' }
        }
        if (pattern.source.includes('month') && !match[1]) {
          return { months: 1, period: 'last month' }
        }
        const months = parseInt(match[1]) || 1
        return { months, period: match[0] }
      }
    }

    // Check for week patterns and convert to months
    const weekPatterns = [
      /(?:last|past|previous)\s+(\d+)\s+weeks?/i,
      /(\d+)\s+weeks?/i
    ]

    for (const pattern of weekPatterns) {
      const match = message.match(pattern)
      if (match) {
        const weeks = parseInt(match[1]) || 1
        const months = Math.ceil(weeks / 4) // Convert weeks to months
        return { months, period: `${weeks} weeks` }
      }
    }

    return undefined
  }

  private extractMentionedUser(message: string, mentionedUserIds: number[]): { name: string; id?: number } | undefined {
    // Use the user IDs that are already extracted from the mention system
    if (mentionedUserIds.length > 0) {
      // For now, just use the first mentioned user (can be extended for multiple users)
      const userId = mentionedUserIds[0]
      const user = this.users.find(u => u.id === userId)
      if (user) {
        return {
          name: `${user.name} ${user.surname || ''}`.trim(),
          id: user.id
        }
      }
    }

    return undefined
  }

  private generateGeneralizedResponse(message: string, username: string, months: number, requestType: string): string {
    return `User is requesting ${requestType} data for ${username} covering the last ${months} month${months > 1 ? 's' : ''}. Original query: "${message}"`
  }
}

// Utility function to create analyzer instance
export const createQueryAnalyzer = (users: User[]) => new QueryAnalyzer(users)
