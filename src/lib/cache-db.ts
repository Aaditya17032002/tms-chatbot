// IndexedDB utility for caching API responses with TTL
export interface CachedData {
  id: string
  data: any
  timestamp: number
  ttl: number // Time to live in milliseconds
  type: 'timesheet' | 'report' | 'general'
}

class CacheDB {
  private dbName = 'ChatbotCache'
  private version = 1
  private storeName = 'apiResponses'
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
        
        // Create object store if it doesn't exist
        if (!db.objectStoreNames.contains(this.storeName)) {
          const store = db.createObjectStore(this.storeName, { keyPath: 'id' })
          store.createIndex('timestamp', 'timestamp', { unique: false })
          store.createIndex('type', 'type', { unique: false })
        }
      }
    })
  }

  async set(key: string, data: any, ttlDays: number = 3, type: CachedData['type'] = 'general'): Promise<void> {
    if (!this.db) await this.init()
    
    const ttl = ttlDays * 24 * 60 * 60 * 1000 // Convert days to milliseconds
    const cachedData: CachedData = {
      id: key,
      data,
      timestamp: Date.now(),
      ttl,
      type
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readwrite')
      const store = transaction.objectStore(this.storeName)
      const request = store.put(cachedData)
      
      request.onerror = () => reject(request.error)
      request.onsuccess = () => resolve()
    })
  }

  async get(key: string): Promise<any | null> {
    if (!this.db) await this.init()

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readonly')
      const store = transaction.objectStore(this.storeName)
      const request = store.get(key)
      
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const result = request.result as CachedData
        
        if (!result) {
          resolve(null)
          return
        }

        // Check if data has expired
        const now = Date.now()
        if (now - result.timestamp > result.ttl) {
          // Data expired, delete it
          this.delete(key)
          resolve(null)
          return
        }

        resolve(result.data)
      }
    })
  }

  async delete(key: string): Promise<void> {
    if (!this.db) await this.init()

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readwrite')
      const store = transaction.objectStore(this.storeName)
      const request = store.delete(key)
      
      request.onerror = () => reject(request.error)
      request.onsuccess = () => resolve()
    })
  }

  async cleanup(): Promise<void> {
    if (!this.db) await this.init()

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readwrite')
      const store = transaction.objectStore(this.storeName)
      const request = store.openCursor()
      
      request.onerror = () => reject(request.error)
      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result
        
        if (cursor) {
          const data = cursor.value as CachedData
          const now = Date.now()
          
          // Delete expired entries
          if (now - data.timestamp > data.ttl) {
            cursor.delete()
          }
          
          cursor.continue()
        } else {
          resolve()
        }
      }
    })
  }

  // Get cache statistics
  async getStats(): Promise<{ total: number; byType: Record<string, number> }> {
    if (!this.db) await this.init()

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readonly')
      const store = transaction.objectStore(this.storeName)
      const request = store.openCursor()
      
      let total = 0
      const byType: Record<string, number> = {}
      
      request.onerror = () => reject(request.error)
      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result
        
        if (cursor) {
          const data = cursor.value as CachedData
          total++
          byType[data.type] = (byType[data.type] || 0) + 1
          cursor.continue()
        } else {
          resolve({ total, byType })
        }
      }
    })
  }
}

// Singleton instance
export const cacheDB = new CacheDB()

// Auto cleanup on initialization
if (typeof window !== 'undefined') {
  cacheDB.init().then(() => {
    cacheDB.cleanup()
  }).catch(console.error)
}
