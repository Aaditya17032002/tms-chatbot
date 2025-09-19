'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import { MentionInput } from '@/components/ui/mention-input'
import { Send, Paperclip, Mic } from 'lucide-react'
import { cn } from '@/lib/utils'
import { User } from '@/lib/database'

interface PromptInputProps {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  onMentionSelect?: (userId: number, userName: string) => void
  users?: User[]
  placeholder?: string
  disabled?: boolean
  className?: string
}

export function PromptInput({
  value,
  onChange,
  onSubmit,
  onMentionSelect,
  users = [],
  placeholder = "Type your message...",
  disabled = false,
  className
}: PromptInputProps) {
  const handleMentionSelect = (userId: number, userName: string) => {
    if (onMentionSelect) {
      onMentionSelect(userId, userName)
    }
  }

  return (
    <div className={cn('flex items-start space-x-2 p-4 border-t', className)}>
      <Button variant="ghost" size="icon" className="shrink-0 mt-1">
        <Paperclip className="h-4 w-4" />
      </Button>
      <MentionInput
        value={value}
        onChange={onChange}
        onSubmit={onSubmit}
        onMentionSelect={handleMentionSelect}
        users={users}
        placeholder={placeholder}
        disabled={disabled}
        className="flex-1"
      />
      <Button variant="ghost" size="icon" className="shrink-0 mt-1">
        <Mic className="h-4 w-4" />
      </Button>
      <Button
        onClick={onSubmit} 
        disabled={disabled || !value?.trim()}
        size="icon"
        className="shrink-0 mt-1"
      >
        <Send className="h-4 w-4" />
      </Button>
    </div>
  )
}