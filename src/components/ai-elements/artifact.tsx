'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CodeBlock } from './code-block'
import { Eye, Code, Download, Copy, Play, RotateCcw, Share } from 'lucide-react'
import { cn } from '@/lib/utils'

// AI SDK inspired artifact components
export function Artifact({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('w-full max-w-4xl border rounded-lg shadow-sm bg-card', className)} {...props}>
      {children}
    </div>
  )
}

export function ArtifactHeader({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('flex items-center justify-between p-4 border-b', className)} {...props}>
      {children}
    </div>
  )
}

export function ArtifactTitle({ children, className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3 className={cn('text-lg font-semibold', className)} {...props}>
      {children}
    </h3>
  )
}

export function ArtifactDescription({ children, className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={cn('text-sm text-muted-foreground', className)} {...props}>
      {children}
    </p>
  )
}

export function ArtifactActions({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('flex items-center gap-2', className)} {...props}>
      {children}
    </div>
  )
}

interface ArtifactActionProps extends React.ComponentProps<typeof Button> {
  icon?: React.ComponentType<{ className?: string }>
  label?: string
  tooltip?: string
}

export function ArtifactAction({ icon: Icon, label, tooltip, className, ...props }: ArtifactActionProps) {
  return (
    <Button
      variant="ghost"
      size="sm"
      className={cn('h-8 w-8 p-0', className)}
      title={tooltip || label}
      {...props}
    >
      {Icon && <Icon className="h-4 w-4" />}
      {label && !Icon && <span className="text-xs">{label}</span>}
    </Button>
  )
}

export function ArtifactContent({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('p-4', className)} {...props}>
      {children}
    </div>
  )
}

// Enhanced artifact component for our use case
interface EnhancedArtifactProps {
  title: string
  type: 'code' | 'html' | 'react' | 'text'
  content: string
  description?: string
  preview?: boolean
  className?: string
}

export function EnhancedArtifact({ 
  title, 
  type, 
  content, 
  description, 
  preview = true, 
  className 
}: EnhancedArtifactProps) {
  const [activeTab, setActiveTab] = React.useState(preview && type === 'html' ? 'preview' : 'code')

  const downloadContent = () => {
    const blob = new Blob([content], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${title.toLowerCase().replace(/\s+/g, '-')}.${getFileExtension(type)}`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const copyContent = () => {
    navigator.clipboard.writeText(content)
  }

  const getFileExtension = (type: string) => {
    switch (type) {
      case 'html': return 'html'
      case 'react': return 'jsx'
      case 'code': return 'js'
      default: return 'txt'
    }
  }

  return (
    <Artifact className={className}>
      <ArtifactHeader>
        <div>
          <ArtifactTitle>{title}</ArtifactTitle>
          {description && <ArtifactDescription>{description}</ArtifactDescription>}
        </div>
        <ArtifactActions>
          {type === 'html' && (
            <ArtifactAction icon={Play} label="Run" tooltip="Run code" />
          )}
          <ArtifactAction icon={Copy} label="Copy" tooltip="Copy to clipboard" onClick={copyContent} />
          <ArtifactAction icon={RotateCcw} label="Regenerate" tooltip="Regenerate" />
          <ArtifactAction icon={Download} label="Download" tooltip="Download file" onClick={downloadContent} />
          <ArtifactAction icon={Share} label="Share" tooltip="Share" />
        </ArtifactActions>
      </ArtifactHeader>
      
      <ArtifactContent>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          {preview && type === 'html' && (
            <>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="preview">
                  <Eye className="h-4 w-4 mr-2" />
                  Preview
                </TabsTrigger>
                <TabsTrigger value="code">
                  <Code className="h-4 w-4 mr-2" />
                  Code
                </TabsTrigger>
              </TabsList>
              <TabsContent value="preview" className="mt-4">
                <div className="border rounded-lg bg-background">
                  <iframe
                    srcDoc={content}
                    className="w-full h-96 border-0 rounded"
                    sandbox="allow-scripts allow-same-origin"
                    title={title}
                  />
                </div>
              </TabsContent>
              <TabsContent value="code" className="mt-4">
                <CodeBlock language={type}>
                  {content}
                </CodeBlock>
              </TabsContent>
            </>
          )}
          {(!preview || type !== 'html') && (
            <div className="mt-4">
              <CodeBlock language={type}>
                {content}
              </CodeBlock>
            </div>
          )}
        </Tabs>
      </ArtifactContent>
    </Artifact>
  )
}

// Keep backward compatibility
export { EnhancedArtifact as Artifact }