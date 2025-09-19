'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { User } from '@/lib/database'

export interface MentionInputProps {
  value: string
  onChange: (value: string) => void
  onSubmit: (e?: React.FormEvent) => void
  onMentionSelect: (userId: number, userName: string) => void
  users: User[]
  disabled?: boolean
  placeholder?: string
  className?: string
}

export function MentionInput({
  value,
  onChange,
  onSubmit,
  onMentionSelect,
  users,
  disabled = false,
  placeholder = "Type a message...",
  className
}: MentionInputProps) {
  const [showSuggestions, setShowSuggestions] = React.useState(false)
  const [suggestions, setSuggestions] = React.useState<User[]>([])
  const [selectedSuggestionIndex, setSelectedSuggestionIndex] = React.useState(0)
  const [currentMentionQuery, setCurrentMentionQuery] = React.useState('')
  const [mentionStart, setMentionStart] = React.useState(-1)
  const [cursorPosition, setCursorPosition] = React.useState(0)
  
  const textareaRef = React.useRef<HTMLTextAreaElement>(null)
  const suggestionsRef = React.useRef<HTMLDivElement>(null)


  // Handle textarea input changes
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const currentValue = e.target.value
    const cursorPos = e.target.selectionStart || 0
    setCursorPosition(cursorPos)

    // Check for @ mentions
    const textBeforeCursor = currentValue.substring(0, cursorPos)
    const lastAtIndex = textBeforeCursor.lastIndexOf('@')

    if (lastAtIndex !== -1) {
      const textAfterAt = textBeforeCursor.substring(lastAtIndex + 1)
      
      // Only show suggestions if typing new mention
      if (!textAfterAt.includes(' ') && !textAfterAt.includes('\n') && 
          textAfterAt.length <= 50) {
        setMentionStart(lastAtIndex)
        setCurrentMentionQuery(textAfterAt)
        
        // Filter users
        const filteredUsers = users.filter(user => {
          const fullName = `${user.name} ${user.surname || ''}`.trim().toLowerCase()
          return fullName.includes(textAfterAt.toLowerCase())
        }).slice(0, 10)
        
        setSuggestions(filteredUsers)
        setShowSuggestions(filteredUsers.length > 0)
        setSelectedSuggestionIndex(0)
      } else {
        setShowSuggestions(false)
      }
    } else {
      setShowSuggestions(false)
    }

    onChange(currentValue)
  }


  // Handle mention selection
  const selectMention = (user: User) => {
    if (!textareaRef.current || mentionStart === -1) return

    const currentText = textareaRef.current.value
    const beforeMention = currentText.substring(0, mentionStart)
    const afterMention = currentText.substring(mentionStart + 1 + currentMentionQuery.length)
    
    // Create the mention text as normal text (no special formatting in input)
    const fullName = `${user.name} ${user.surname || ''}`.trim()
    const newValue = beforeMention + `@${fullName}` + ' ' + afterMention

    // Close suggestions
    setShowSuggestions(false)
    setMentionStart(-1)
    setCurrentMentionQuery('')

    // Update the value
    onChange(newValue)
    onMentionSelect(user.id, fullName)

    // Update cursor position
    setTimeout(() => {
      if (textareaRef.current) {
        // Position cursor after the mention + space
        const newCursorPos = beforeMention.length + `@${fullName}`.length + 1
        textareaRef.current.setSelectionRange(newCursorPos, newCursorPos)
        textareaRef.current.focus()
      }
    }, 0)
  }

  // Handle keyboard events
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (showSuggestions && suggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSelectedSuggestionIndex(prev => 
          prev < suggestions.length - 1 ? prev + 1 : 0
        )
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSelectedSuggestionIndex(prev => 
          prev > 0 ? prev - 1 : suggestions.length - 1
        )
      } else if (e.key === 'Tab' || e.key === 'Enter') {
        if (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey)) {
          e.preventDefault()
          selectMention(suggestions[selectedSuggestionIndex])
        }
      } else if (e.key === 'Escape') {
        e.preventDefault()
        setShowSuggestions(false)
      }
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      onSubmit(e)
    }
  }


  // Update textarea when value changes externally
  React.useEffect(() => {
    if (textareaRef.current) {
      if (textareaRef.current.value !== value) {
        textareaRef.current.value = value
      }
    }
  }, [value])


  return (
    <div className={cn("relative", className)}>
      <textarea
        ref={textareaRef}
        value={value}
        onChange={handleInputChange}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        placeholder={placeholder}
        className={cn(
          "w-full p-3 text-sm rounded-md border border-input bg-background",
          "placeholder:text-muted-foreground",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          "disabled:cursor-not-allowed disabled:opacity-50",
          "resize-none overflow-hidden",
          "min-h-[44px] max-h-32",
          "mention-input mention-text-styling"
        )}
        rows={1}
        onInput={(e) => {
          // Auto-resize textarea
          const target = e.target as HTMLTextAreaElement
          target.style.height = 'auto'
          target.style.height = `${Math.min(target.scrollHeight, 128)}px`
        }}
      />
      
      <style jsx>{`
        .mention-input {
          color: inherit;
        }
        .mention-input::placeholder {
          color: inherit;
        }
      `}</style>

      {/* Suggestions dropdown */}
      {showSuggestions && suggestions.length > 0 && (
        <div
          ref={suggestionsRef}
          className="absolute bottom-full left-0 right-0 mb-2 bg-popover border rounded-md shadow-md max-h-48 overflow-y-auto z-50"
        >
          {suggestions.map((user, index) => (
            <div
              key={user.id}
              className={cn(
                "px-3 py-2 cursor-pointer border-b last:border-b-0",
                "hover:bg-accent hover:text-accent-foreground",
                index === selectedSuggestionIndex && "bg-accent text-accent-foreground"
              )}
              onClick={() => selectMention(user)}
            >
              <div className="font-medium">
                {user.name} {user.surname || ''}
              </div>
              <div className="text-xs text-muted-foreground">
                {user.email || 'No email'}
                {user.department && ` • ${user.department}`}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}