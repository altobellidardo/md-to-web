import { useState } from 'react'
import { toast } from 'react-hot-toast'

export function useFileUpload(onContentLoad: (content: string) => void) {
  const [isDragging, setIsDragging] = useState(false)

  const processFile = (file: File) => {
    if (
      !file.name.endsWith('.md') &&
      !file.name.endsWith('.txt') &&
      file.type !== 'text/markdown' &&
      file.type !== 'text/plain'
    ) {
      toast.error('Invalid file type. Please use .md or .txt')
      return
    }

    const reader = new FileReader()
    reader.onload = (e) => {
      const text = e.target?.result
      if (typeof text === 'string') {
        onContentLoad(text)
        toast.success(`Loaded: ${file.name}`)
      }
    }
    reader.readAsText(file)
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) processFile(file)
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = () => {
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) processFile(file)
  }

  return {
    isDragging,
    handleFileSelect,
    handleDragOver,
    handleDragLeave,
    handleDrop
  }
}
