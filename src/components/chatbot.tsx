'use client'

import * as React from 'react'
import ReactMarkdown from 'react-markdown'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Message, MessageContent } from '@/components/ai-elements/message'
import { Response } from '@/components/ai-elements/response'
import { PromptInput } from '@/components/ai-elements/prompt-input'
import { Conversation } from '@/components/ai-elements/conversation'
import { Actions } from '@/components/ai-elements/actions'
import { Loader } from '@/components/ai-elements/loader'
import { Suggestions } from '@/components/ai-elements/suggestion'
import { Artifact } from '@/components/ai-elements/artifact'
import { CodeBlock } from '@/components/ai-elements/code-block'
import { Sources } from '@/components/ai-elements/sources'
import { Task } from '@/components/ai-elements/task'
import { Tool } from '@/components/ai-elements/tool'
import { WebPreview } from '@/components/ai-elements/web-preview'
import { Branch } from '@/components/ai-elements/branch'
import { MessageCircle, Minimize2, Maximize2, X, Plus, Settings } from 'lucide-react'
import { cn } from '@/lib/utils'
import { User } from '@/lib/database'
import { initializeUsersData } from '@/lib/sql-client'
import { createDataService, DataService } from '@/lib/data-service'
import { conversationDB, StoredConversation, ConversationMessage } from '@/lib/conversation-db'
import { titleGenerator } from '@/lib/title-generator'

interface ChatbotProps {
  className?: string
}

export function Chatbot({ className }: ChatbotProps) {
  const [isOpen, setIsOpen] = React.useState(false)
  const [isMinimized, setIsMinimized] = React.useState(false)
  const [isFullscreen, setIsFullscreen] = React.useState(false)
  const [conversations, setConversations] = React.useState<StoredConversation[]>([])
  const [activeConversationId, setActiveConversationId] = React.useState<string>('')
  const [users, setUsers] = React.useState<User[]>([])
  const [conversationMentions, setConversationMentions] = React.useState<{[conversationId: string]: number[]}>({})
  
  const [inputValue, setInputValue] = React.useState('')
  const [isLoadingConversations, setIsLoadingConversations] = React.useState(true)
  
  // Initialize data service when users are loaded
  const dataService = React.useMemo(() => 
    users.length > 0 ? createDataService(users) : null, 
    [users]
  )
  
  // Get current conversation messages
  const currentConversation = conversations.find(c => c.id === activeConversationId)
  const messages = currentConversation?.messages || []
  const [status, setStatus] = React.useState<'idle' | 'submitted' | 'streaming' | 'completed'>('idle')
  const [streamingMessageId, setStreamingMessageId] = React.useState<string | null>(null)

  // Initialize users and conversations on component mount
  React.useEffect(() => {
    const initializeData = async () => {
      try {
        // Load users
        const userData = await initializeUsersData()
        setUsers(userData)
        console.log('Users loaded:', userData.length)
      } catch (error) {
        console.error('Failed to load users:', error)
        
        // Fallback to mock users for testing
        const mockUsers: User[] = [
          { id: 19, name: 'Aditya', surname: 'Jangam', email: 'aditya@example.com', department: 'IT' },
          { id: 20, name: 'Krunal', surname: 'Vasava', email: 'krunal@example.com', department: 'HR' },
          { id: 21, name: 'John', surname: 'Doe', email: 'john@example.com', department: 'Finance' }
        ]
        setUsers(mockUsers)
        console.log('Using mock users for testing:', mockUsers.length)
      }

      try {
        // Load conversations from IndexedDB
        const storedConversations = await conversationDB.getAllConversations()
        
        if (storedConversations.length > 0) {
          setConversations(storedConversations)
          setActiveConversationId(storedConversations[0].id)
          console.log('Loaded conversations:', storedConversations.length)
        } else {
          // Create first conversation
          const newConversation = await conversationDB.createConversation()
          setConversations([newConversation])
          setActiveConversationId(newConversation.id)
          console.log('Created first conversation')
        }
      } catch (error) {
        console.error('Failed to load conversations:', error)
        // Create fallback conversation
        const fallbackConversation = await conversationDB.createConversation()
        setConversations([fallbackConversation])
        setActiveConversationId(fallbackConversation.id)
      } finally {
        setIsLoadingConversations(false)
      }
    }

    initializeData()
  }, [])
  
  // Custom streaming function - faster speed (2-3 words at a time)
  const streamText = (text: string, messageId: string) => {
    const words = text.split(' ')
    let wordIndex = 0
    
    const interval = setInterval(() => {
      if (wordIndex < words.length) {
        // Stream 2-3 words at a time for ChatGPT-like speed
        const wordsToAdd = Math.min(3, words.length - wordIndex)
        const currentWords = words.slice(0, wordIndex + wordsToAdd)
        const currentText = currentWords.join(' ')
        
        setConversations(prev => 
          prev.map(conv => 
            conv.id === activeConversationId
              ? {
                  ...conv,
                  messages: conv.messages.map(msg => 
                    msg.id === messageId 
                      ? { ...msg, content: currentText }
                      : msg
                  )
                }
              : conv
          )
        )
        wordIndex += wordsToAdd
      } else {
        clearInterval(interval)
        setStreamingMessageId(null)
        setStatus('completed')
        
        // Save final message content to IndexedDB and potentially update title
        setTimeout(async () => {
          try {
            const conversation = await conversationDB.getConversation(activeConversationId)
            if (conversation) {
              const messageIndex = conversation.messages.findIndex(m => m.id === messageId)
              if (messageIndex !== -1) {
                conversation.messages[messageIndex].content = text
                await conversationDB.saveConversation(conversation)
                console.log('Final message content saved to IndexedDB')
                
                // Check if we should generate a new title
                if (titleGenerator.shouldRegenerateTitle(conversation.title, conversation.messages.length)) {
                  generateConversationTitle(activeConversationId)
                }
              }
            }
          } catch (error) {
            console.error('Failed to save final message content:', error)
          }
        }, 100)
      }
    }, 100) // 100ms per 2-3 words for natural ChatGPT-like speed
  }

  const suggestions = [
    "Help me write a React component",
    "Explain how async/await works", 
    "Create a simple HTML form",
    "What are the best practices for API design?",
    "Show me a code example with syntax highlighting",
    "Create an artifact with preview functionality"
  ]

  // Example data for demonstrating AI elements
  const exampleSources = [
    {
      title: "React Documentation",
      url: "https://react.dev",
      type: "web" as const,
      description: "Official React documentation"
    },
    {
      title: "MDN Web Docs",
      url: "https://developer.mozilla.org",
      type: "web" as const,
      description: "Web development resources"
    }
  ]

  const exampleTools = [
    {
      name: "Code Formatter",
      description: "Format and beautify your code",
      parameters: [
        { name: "language", type: "string" as const, required: true, description: "Programming language" },
        { name: "indent", type: "number" as const, defaultValue: 2, description: "Indentation size" }
      ]
    }
  ]

  const handleSuggestionClick = (suggestion: string) => {
    console.log('Suggestion clicked:', suggestion)
    // Automatically submit when a suggestion is clicked (input will be cleared in submitMessage)
    submitMessage(suggestion)
  }

  const handleMentionSelect = (userId: number, userName: string) => {
    console.log('User mentioned:', { userId, userName })
  }

  // Generate conversation title using LLM
  const generateConversationTitle = async (conversationId: string) => {
    try {
      const conversation = await conversationDB.getConversation(conversationId)
      if (!conversation || conversation.messages.length < 2) {
        return
      }

      console.log('Generating title for conversation:', conversationId)
      
      const newTitle = await titleGenerator.generateTitle(
        conversation.messages.map(msg => ({
          role: msg.role,
          content: msg.content
        }))
      )

      if (newTitle && newTitle !== conversation.title) {
        // Update in IndexedDB
        await conversationDB.updateConversationTitle(conversationId, newTitle)
        
        // Update local state
        setConversations(prev => 
          prev.map(conv => 
            conv.id === conversationId 
              ? { ...conv, title: newTitle }
              : conv
          )
        )
        
        console.log('Updated conversation title:', newTitle)
      }
    } catch (error) {
      console.error('Failed to generate conversation title:', error)
    }
  }

  // Parse mentions from message content - handle multiple mentions
  const extractMentionedUserIds = (content: string): number[] => {
    const userIds: number[] = []
    
    // Find all @mentions in the content
    const mentionRegex = /@([A-Za-z]+(?:\s+[A-Za-z]+)*)/g
    let match
    
    console.log('Extracting mentions from:', content)
    console.log('Available users:', users.map(u => ({ id: u.id, name: `${u.name} ${u.surname || ''}`.trim() })))
    
    while ((match = mentionRegex.exec(content)) !== null) {
      const mentionedName = match[1].trim()
      console.log('Found mention:', mentionedName)
      
      // Find user by name (case insensitive)
      const user = users.find(u => {
        const fullName = `${u.name} ${u.surname || ''}`.trim()
        return fullName.toLowerCase() === mentionedName.toLowerCase()
      })
      
      if (user && !userIds.includes(user.id)) {
        console.log('Matched user:', user.id, user.name)
        userIds.push(user.id)
      }
    }

    console.log('Extracted user IDs:', userIds)
    return userIds
  }

  const submitMessage = async (messageContent: string) => {
    const content = messageContent.trim()
    console.log('Submitting message:', content)
    
    if (!content) {
      console.error('Cannot submit - content is empty')
      return
    }

    setStatus('submitted')
    
    // Clear input box immediately when user submits
    setInputValue('')
    
    // Extract mentioned user IDs from content
    const messageMentions = extractMentionedUserIds(content)
    
    // Update conversation mentions with new mentions from this message
    if (messageMentions.length > 0) {
      setConversationMentions(prev => {
        const currentMentions = prev[activeConversationId] || []
        const updatedMentions = [...new Set([...currentMentions, ...messageMentions])] // Remove duplicates
        return {
          ...prev,
          [activeConversationId]: updatedMentions
        }
      })
    }
    
    // Add user message immediately
    const userMessageId = Date.now().toString()
    const userMessage: ConversationMessage = {
      id: userMessageId,
      role: 'user' as const,
      content: content,
      timestamp: Date.now(),
      mentionedUsers: messageMentions
    }
    
    // Save to IndexedDB and update state
    try {
      await conversationDB.addMessageToConversation(activeConversationId, userMessage)
      
      // Update local state
      setConversations(prev => 
        prev.map(conv => 
          conv.id === activeConversationId
            ? { ...conv, messages: [...conv.messages, userMessage] }
            : conv
        )
      )
    } catch (error) {
      console.error('Failed to save user message:', error)
      // Still update local state even if DB save fails
      setConversations(prev => 
        prev.map(conv => 
          conv.id === activeConversationId
            ? { ...conv, messages: [...conv.messages, userMessage] }
            : conv
        )
      )
    }

    try {
      // Process query with intelligent data service
      let enhancedPrompt = content
      let processedData = null
      
      if (dataService) {
        console.log('Processing query with data service...')
        console.log('Users available:', users.length)
        console.log('Message mentions:', messageMentions)
        console.log('Content:', content)
        
        processedData = await dataService.processQuery(content, messageMentions)
        enhancedPrompt = processedData.enhancedPrompt
        
        console.log('Query processed:', {
          isDataRequest: processedData.isDataRequest,
          hasApiData: processedData.hasApiData,
          analysis: processedData.analysis
        })
      } else {
        console.log('Data service not available - users not loaded yet')
      }

      // Build the complete message history including the new user message
      const currentMessages = currentConversation?.messages || []
      const allMessages = [...currentMessages, userMessage].map(msg => ({
        role: msg.role,
        content: msg.content
      }))

      // Use enhanced prompt for AI
      const aiMessages = [
        ...allMessages.slice(0, -1), // All previous messages
        {
          role: 'user',
          content: enhancedPrompt // Use enhanced prompt instead of original
        }
      ]
      
      console.log('Sending to API:', JSON.stringify({ messages: aiMessages }, null, 2))
      
      // Call your custom API
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: aiMessages
        }),
      })

      const data = await response.json()
      
      if (data.success) {
        // Add assistant message and start streaming
        const assistantMessageId = data.messageId
        const assistantMessage: ConversationMessage = {
          id: assistantMessageId,
          role: 'assistant' as const,
          content: '',
          timestamp: Date.now()
        }
        
        // Save initial empty assistant message to IndexedDB
        try {
          await conversationDB.addMessageToConversation(activeConversationId, assistantMessage)
        } catch (error) {
          console.error('Failed to save assistant message:', error)
        }
        
        setConversations(prev => 
          prev.map(conv => 
            conv.id === activeConversationId
              ? { ...conv, messages: [...conv.messages, assistantMessage] }
              : conv
          )
        )
        setStreamingMessageId(assistantMessageId)
        setStatus('streaming')
        
        // Start streaming the response (will save final content when complete)
        streamText(data.message, assistantMessageId)
      } else {
        console.error('API Error:', data)
      }
    } catch (error) {
      console.error('Error sending message:', error)
    } finally {
      if (status === 'submitted') {
        setStatus('idle')
      }
    }
  }

  const handleCustomSubmit = async (e?: React.FormEvent) => {
    console.log('Submit clicked, input:', inputValue)
    if (e) {
      e.preventDefault()
    }
    
    await submitMessage(inputValue)
    // Input is now cleared in submitMessage function
  }

  const createNewConversation = async () => {
    try {
      const newConversation = await conversationDB.createConversation()
      setConversations(prev => [newConversation, ...prev])
      setActiveConversationId(newConversation.id)
      console.log('Created new conversation:', newConversation.id)
    } catch (error) {
      console.error('Failed to create new conversation:', error)
    }
  }

  // Get mentioned users for current conversation
  const getCurrentConversationMentions = (): User[] => {
    const mentionedUserIds = conversationMentions[activeConversationId] || []
    return users.filter(user => mentionedUserIds.includes(user.id))
  }

  // Get all mentioned user IDs from all messages in current conversation
  const getAllMentionsInConversation = (): number[] => {
    const allMentions = new Set<number>()
    
    messages.forEach(message => {
      if (message.mentionedUsers) {
        message.mentionedUsers.forEach(userId => allMentions.add(userId))
      }
    })
    
    return Array.from(allMentions)
  }

  const deleteConversation = async (conversationId: string) => {
    if (conversations.length <= 1) return // Keep at least one conversation
    
    try {
      await conversationDB.deleteConversation(conversationId)
      setConversations(prev => prev.filter(c => c.id !== conversationId))
      
      if (activeConversationId === conversationId) {
        const remainingConversations = conversations.filter(c => c.id !== conversationId)
        setActiveConversationId(remainingConversations[0]?.id || '')
      }
      
      console.log('Deleted conversation:', conversationId)
    } catch (error) {
      console.error('Failed to delete conversation:', error)
    }
  }

  const renderMessageContent = (content: string, role: string) => {
    // Convert @mentions to styled mentions for display - no background, just text color
    const renderContentWithMentions = (text: string) => {
      const mentionRegex = /@([A-Za-z]+(?:\s+[A-Za-z]+)*)/g
      const parts: React.ReactNode[] = []
      let lastIndex = 0
      let match

      while ((match = mentionRegex.exec(text)) !== null) {
        // Add text before mention
        if (match.index > lastIndex) {
          parts.push(text.substring(lastIndex, match.index))
        }

        // Add styled mention - distinctive color, no background
        parts.push(
          <span
            key={`mention-${match.index}`}
            className="text-purple-600 dark:text-purple-400 font-semibold"
          >
            @{match[1]}
          </span>
        )

        lastIndex = match.index + match[0].length
      }

      // Add remaining text
      if (lastIndex < text.length) {
        parts.push(text.substring(lastIndex))
      }

      return parts.length > 0 ? parts : text
    }

    // For assistant messages, use ReactMarkdown to render markdown
    if (role === 'assistant') {
      return (
        <div className="prose max-w-none text-sm break-words overflow-hidden">
          <ReactMarkdown
            components={{
              // Custom code block rendering
              code: ({ node, inline, className, children, ...props }) => {
                const match = /language-(\w+)/.exec(className || '')
                const language = match ? match[1] : ''
                
                if (!inline && language) {
                  const codeContent = String(children).replace(/\n$/, '')
                  
                  // Check if this should be rendered as an artifact
                  if (language === 'html' || language === 'react' || language === 'jsx') {
                    const title = language === 'html' && codeContent.includes('chart') 
                      ? 'Interactive Chart' 
                      : `${language.toUpperCase()} Component`
                    
                    return (
                      <Artifact
                        title={title}
                        type={language as 'html' | 'react'}
                        content={codeContent}
                        preview={true} // Always show preview for artifacts
                      />
                    )
                  }
                  
                  // For regular code blocks (non-artifacts)
                  return (
                    <CodeBlock language={language}>
                      {codeContent}
                    </CodeBlock>
                  )
                }
                
                // Inline code - use default styling from CSS
                return (
                  <code className={className} {...props}>
                    {children}
                  </code>
                )
              }
            }}
          >
            {content}
          </ReactMarkdown>
        </div>
      )
    }
    
    // For user messages, render with mention styling
    return <Response>{renderContentWithMentions(content)}</Response>
  }

  const renderMessage = (message: {id: string, role: 'user' | 'assistant', content: string}) => {
    // Use the simplified message structure
    return renderMessageContent(message.content || '', message.role)
  }

  if (!isOpen) {
    return (
      <Button
        onClick={() => setIsOpen(true)}
        className={cn(
          'fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-lg z-50',
          className
        )}
      >
        <MessageCircle className="h-6 w-6" />
      </Button>
    )
  }

  return (
    <>
    <Card 
      className={cn(
        'fixed bottom-6 right-6 z-50 shadow-2xl transition-all duration-300',
        isMinimized ? 'w-80 h-14' : 'w-96 h-[600px] max-w-[calc(100vw-3rem)]',
        className
      )}
    >
      <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4 border-b">
        <div className="flex items-center space-x-2">
          <MessageCircle className="h-5 w-5" />
          <h3 className="font-semibold">AI Assistant</h3>
        </div>
        <div className="flex items-center space-x-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsFullscreen(true)}
            title="Maximize"
          >
            <Maximize2 className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsMinimized(!isMinimized)}
            title={isMinimized ? "Expand" : "Minimize"}
          >
            {isMinimized ? <Maximize2 className="h-4 w-4" /> : <Minimize2 className="h-4 w-4" />}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsOpen(false)}
            title="Close"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      
      {!isMinimized && (
        <CardContent className="flex flex-col p-0" style={{ height: 'calc(600px - 60px)' }}>
          <div className="flex-1 overflow-hidden">
            <Conversation className="h-full p-4 chat-container">
              {messages.length === 0 && (
                <div className="text-center py-8">
                  <MessageCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <h3 className="font-semibold mb-2">Welcome to AI Assistant</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    I'm here to help you with coding, writing, and answering questions.
                  </p>
                  <Suggestions 
                    suggestions={suggestions}
                    onSuggestionClick={handleSuggestionClick}
                  />
                  
                  {/* Debug test button */}
                  <Button 
                    onClick={() => {
                      console.log('Test button clicked')
                      submitMessage('Hello, this is a test message!')
                    }}
                    className="mt-4"
                    disabled={status === 'submitted' || status === 'streaming'}
                  >
                    Test Message (Debug)
                  </Button>
                  
                  {/* Showcase AI Elements */}
                  <div className="mt-6 space-y-4">
                    <h4 className="text-sm font-medium text-muted-foreground">AI Elements Showcase</h4>
                    
                    <Sources sources={exampleSources} />
                    
                    <Task
                      title="Example Task"
                      description="This demonstrates the task component"
                      status="in-progress"
                    />
                    
                    <Tool
                      name={exampleTools[0].name}
                      description={exampleTools[0].description}
                      parameters={exampleTools[0].parameters}
                      onExecute={(params) => console.log('Tool executed with params:', params)}
                    />
                    
                    <WebPreview
                      url="https://ai-sdk.dev"
                      title="AI SDK Documentation"
                      description="The AI SDK documentation site with comprehensive guides and examples."
                    />
                  </div>
                </div>
              )}
              
              {messages.map((message) => (
                <div key={message.id} className="group">
                  <Message from={message.role as 'user' | 'assistant'}>
                    <MessageContent from={message.role as 'user' | 'assistant'}>
                      {renderMessage(message)}
                    </MessageContent>
                    {message.role === 'assistant' && (
                      <Actions
                        onLike={() => console.log('Liked')}
                        onDislike={() => console.log('Disliked')}
                        onRetry={() => {
                          // Remove the last assistant message and retry
                          const lastUserMessage = messages.filter(m => m.role === 'user').pop()
                          if (lastUserMessage) {
                            setConversations(prev => 
                              prev.map(conv => 
                                conv.id === activeConversationId
                                  ? { ...conv, messages: conv.messages.filter(m => m.id !== message.id) }
                                  : conv
                              )
                            )
                            submitMessage(lastUserMessage.content)
                          }
                        }}
                        onCopy={() => {
                          navigator.clipboard.writeText(message.content || '')
                        }}
                        onShare={() => console.log('Shared')}
                      />
                    )}
                  </Message>
                </div>
              ))}
              
              {status === 'submitted' && (
                <Message from="assistant">
                  <MessageContent from="assistant">
                    <Loader />
                  </MessageContent>
                </Message>
              )}
            </Conversation>
          </div>
          
          <div className="flex-shrink-0">
            <PromptInput
              value={inputValue}
              onChange={(value) => {
                console.log('Input changed:', value)
                setInputValue(value)
              }}
              onSubmit={handleCustomSubmit}
              onMentionSelect={handleMentionSelect}
              users={users}
              disabled={status === 'submitted' || status === 'streaming'}
              placeholder="Ask me anything..."
            />
          </div>
        </CardContent>
      )}
    </Card>
    
    {/* Fullscreen Modal */}
    {isFullscreen && (
      <div className="fixed inset-0 z-50 bg-background flex flex-col">
        {/* Fullscreen Header */}
        <div className="flex items-center justify-between p-4 border-b bg-card">
          <div className="flex items-center space-x-4">
            <MessageCircle className="h-6 w-6" />
            <h1 className="text-xl font-semibold">AI Assistant</h1>
          </div>
          <div className="flex items-center space-x-2">
            <Button onClick={createNewConversation} variant="outline" size="sm">
              <Plus className="h-4 w-4 mr-2" />
              New Chat
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsFullscreen(false)}
              title="Exit Fullscreen"
            >
              <X className="h-5 w-5" />
            </Button>
          </div>
        </div>
        
        <div className="flex flex-1 overflow-hidden">
          {/* Sidebar with conversation history */}
          <div className="w-80 border-r bg-card/50 flex flex-col">
            <div className="p-4 border-b">
                     <h2 className="font-medium text-sm text-muted-foreground">Conversations</h2>
                     {/* Show current conversation mentions */}
                     {currentConversation?.mentionedUsers && currentConversation.mentionedUsers.length > 0 && (
                       <div className="mt-2 p-2 bg-muted/30 rounded text-xs">
                         <div className="font-medium mb-1">Mentioned Users:</div>
                         {currentConversation.mentionedUsers.map(userId => {
                           const user = users.find(u => u.id === userId)
                           return user ? (
                             <div key={user.id} className="text-purple-600 dark:text-purple-400">
                               @{user.name} {user.surname || ''}
                             </div>
                           ) : null
                         })}
                       </div>
                     )}
            </div>
            <ScrollArea className="flex-1 p-2">
              {conversations.map((conv) => (
                <div
                  key={conv.id}
                  className={cn(
                    "flex items-center justify-between p-3 rounded-lg cursor-pointer hover:bg-accent/50 mb-1 group",
                    activeConversationId === conv.id && "bg-accent"
                  )}
                  onClick={() => setActiveConversationId(conv.id)}
                >
                   <div className="flex-1 min-w-0">
                     <p className="text-sm font-medium truncate">
                       {conv.title}
                     </p>
                     <p className="text-xs text-muted-foreground">
                       {conv.messages.length} messages • {new Date(conv.updatedAt).toLocaleDateString()}
                     </p>
                   </div>
                  {conversations.length > 1 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="opacity-0 group-hover:opacity-100 h-8 w-8 p-0"
                      onClick={(e) => {
                        e.stopPropagation()
                        deleteConversation(conv.id)
                      }}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              ))}
            </ScrollArea>
          </div>
          
          {/* Main chat area */}
          <div className="flex-1 flex flex-col">
            <div className="flex-1 overflow-hidden">
               <Conversation className="h-full p-6 chat-container max-w-4xl mx-auto">
                {messages.length === 0 && (
                  <div className="text-center py-12">
                    <MessageCircle className="h-16 w-16 mx-auto mb-6 text-muted-foreground" />
                    <h3 className="text-lg font-semibold mb-3">Welcome to AI Assistant</h3>
                    <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                      I'm here to help you with coding, writing, and answering questions. Start a conversation below.
                    </p>
                    <Suggestions 
                      suggestions={suggestions}
                      onSuggestionClick={handleSuggestionClick}
                    />
                  </div>
                )}
                
                {messages.map((message) => (
                  <div key={message.id} className="group max-w-4xl mx-auto">
                    <Message from={message.role as 'user' | 'assistant'}>
                      <MessageContent from={message.role as 'user' | 'assistant'}>
                        <div className="max-w-none break-words overflow-hidden">
                          {renderMessage(message)}
                        </div>
                      </MessageContent>
                      {message.role === 'assistant' && (
                        <Actions
                          onLike={() => console.log('Liked')}
                          onDislike={() => console.log('Disliked')}
                          onRetry={() => {
                            const lastUserMessage = messages.filter(m => m.role === 'user').pop()
                            if (lastUserMessage) {
                              setConversations(prev => 
                                prev.map(conv => 
                                  conv.id === activeConversationId
                                    ? { ...conv, messages: conv.messages.filter(m => m.id !== message.id) }
                                    : conv
                                )
                              )
                              submitMessage(lastUserMessage.content)
                            }
                          }}
                          onCopy={() => {
                            navigator.clipboard.writeText(message.content || '')
                          }}
                          onShare={() => console.log('Shared')}
                        />
                      )}
                    </Message>
                  </div>
                ))}
                
                {status === 'submitted' && (
                  <div className="max-w-4xl mx-auto">
                    <Message from="assistant">
                      <MessageContent from="assistant">
                        <Loader />
                      </MessageContent>
                    </Message>
                  </div>
                )}
              </Conversation>
            </div>
            
            <div className="flex-shrink-0 border-t bg-card/50">
              <div className="max-w-4xl mx-auto p-6">
                <PromptInput
                  value={inputValue}
                  onChange={(value) => setInputValue(value)}
                  onSubmit={handleCustomSubmit}
                  onMentionSelect={handleMentionSelect}
                  users={users}
                  disabled={status === 'submitted' || status === 'streaming'}
                  placeholder="Ask me anything..."
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    )}
  </>
  )
}