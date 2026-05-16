'use client'

import { Loader2, Trash2 } from 'lucide-react'
import { useTransition } from 'react'
import { toast } from 'react-hot-toast'
import { deletePostAction } from '@/app/actions/post-actions'
import { Button } from '@/components/ui/button'

interface DeletePostButtonProps {
  postId: string
  title: string
}

export function DeletePostButton({ postId, title }: DeletePostButtonProps) {
  const [isPending, startTransition] = useTransition()

  const handleDelete = () => {
    if (!confirm('Are you sure you want to decommission this node?')) return

    startTransition(async () => {
      const result = await deletePostAction(postId)
      if (result.error) {
        toast.error(result.error)
      } else {
        toast.success('Node decommissioned successfully')
      }
    })
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={handleDelete}
      disabled={isPending}
      className="size-11 rounded-xl bg-destructive/5 text-destructive/40 hover:bg-destructive hover:text-destructive-foreground transition-all active:scale-90 border border-destructive/10"
      title={title}
    >
      {isPending ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <Trash2 className="size-4" />
      )}
    </Button>
  )
}
