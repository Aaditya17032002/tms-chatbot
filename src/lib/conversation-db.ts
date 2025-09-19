// IndexedDB for conversation persistence and memory management
export interface ConversationMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: number
  mentionedUsers?: number[]
}

export interface StoredConversation {
  id: string
  title: string
  messages: ConversationMessage[]
  createdAt: number
  updatedAt: number
  mentionedUsers: number[] // Accumulated mentioned users across all messages
}

class ConversationDB {
  private dbName = 'ChatbotConversations'
  private version = 1
  private storeName = 'conversations'
  private db: IDBDatabase | null = null

  async init(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version)
      
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        this.db = request.result
        resolve()
      }
      
      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result
        
        // Create conversations store
        if (!db.objectStoreNames.contains(this.storeName)) {
          const store = db.createObjectStore(this.storeName, { keyPath: 'id' })
          store.createIndex('updatedAt', 'updatedAt', { unique: false })
          store.createIndex('createdAt', 'createdAt', { unique: false })
          store.createIndex('title', 'title', { unique: false })
        }
      }
    })
  }

  async saveConversation(conversation: StoredConversation): Promise<void> {
    if (!this.db) await this.init()

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readwrite')
      const store = transaction.objectStore(this.storeName)
      
      // Update timestamp
      conversation.updatedAt = Date.now()
      
      const request = store.put(conversation)
      request.onerror = () => reject(request.error)
      request.onsuccess = () => resolve()
    })
  }

  async getConversation(id: string): Promise<StoredConversation | null> {
    if (!this.db) await this.init()

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readonly')
      const store = transaction.objectStore(this.storeName)
      const request = store.get(id)
      
      request.onerror = () => reject(request.error)
      request.onsuccess = () => resolve(request.result || null)
    })
  }

  async getAllConversations(): Promise<StoredConversation[]> {
    if (!this.db) await this.init()

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readonly')
      const store = transaction.objectStore(this.storeName)
      const index = store.index('updatedAt')
      const request = index.getAll()
      
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        // Sort by updatedAt descending (most recent first)
        const conversations = request.result.sort((a, b) => b.updatedAt - a.updatedAt)
        resolve(conversations)
      }
    })
  }

  async deleteConversation(id: string): Promise<void> {
    if (!this.db) await this.init()

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readwrite')
      const store = transaction.objectStore(this.storeName)
      const request = store.delete(id)
      
      request.onerror = () => reject(request.error)
      request.onsuccess = () => resolve()
    })
  }

  async addMessageToConversation(
    conversationId: string, 
    message: ConversationMessage
  ): Promise<void> {
    const conversation = await this.getConversation(conversationId)
    
    if (!conversation) {
      throw new Error(`Conversation ${conversationId} not found`)
    }

    // Add message to conversation
    conversation.messages.push(message)
    
    // Update accumulated mentioned users
    if (message.mentionedUsers && message.mentionedUsers.length > 0) {
      const existingUsers = new Set(conversation.mentionedUsers)
      message.mentionedUsers.forEach(userId => existingUsers.add(userId))
      conversation.mentionedUsers = Array.from(existingUsers)
    }

    // Update title if it's still default and we have user messages
    if (conversation.title === 'New Chat' && message.role === 'user') {
      conversation.title = message.content.length > 50 
        ? message.content.substring(0, 50) + '...'
        : message.content
    }

    await this.saveConversation(conversation)
  }

  async createConversation(title: string = 'New Chat'): Promise<StoredConversation> {
    const conversation: StoredConversation = {
      id: Date.now().toString(),
      title,
      messages: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
      mentionedUsers: []
    }

    await this.saveConversation(conversation)
    return conversation
  }

  async updateConversationTitle(id: string, title: string): Promise<void> {
    const conversation = await this.getConversation(id)
    if (!conversation) {
      throw new Error(`Conversation ${id} not found`)
    }

    conversation.title = title
    await this.saveConversation(conversation)
  }

  // Get conversation context for AI (last N messages)
  async getConversationContext(id: string, maxMessages: number = 20): Promise<ConversationMessage[]> {
    const conversation = await this.getConversation(id)
    if (!conversation) {
      return []
    }

    // Return last N messages for context
    return conversation.messages.slice(-maxMessages)
  }

  // Clean up old conversations (keep only last 50)
  async cleanup(maxConversations: number = 50): Promise<void> {
    const conversations = await this.getAllConversations()
    
    if (conversations.length > maxConversations) {
      const toDelete = conversations.slice(maxConversations)
      
      for (const conv of toDelete) {
        await this.deleteConversation(conv.id)
      }
    }
  }

  // Search conversations by content
  async searchConversations(query: string): Promise<StoredConversation[]> {
    const conversations = await this.getAllConversations()
    const lowerQuery = query.toLowerCase()
    
    return conversations.filter(conv => 
      conv.title.toLowerCase().includes(lowerQuery) ||
      conv.messages.some(msg => 
        msg.content.toLowerCase().includes(lowerQuery)
      )
    )
  }
}

// Singleton instance
export const conversationDB = new ConversationDB()

// Auto-initialize and cleanup
if (typeof window !== 'undefined') {
  conversationDB.init().then(() => {
    conversationDB.cleanup()
  }).catch(console.error)
}
