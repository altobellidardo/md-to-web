"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";

export async function deletePostAction(postId: string) {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({
    headers: requestHeaders,
  });

  if (!session) {
    return { error: "Unauthorized" };
  }

  const post = await prisma.post.findUnique({
    where: { id: postId },
  });

  if (!post) {
    return { error: "Post not found" };
  }

  if (post.userId !== session.user.id) {
    return { error: "Forbidden: You don't own this post" };
  }

  await prisma.post.delete({
    where: { id: postId },
  });

  revalidatePath("/dashboard");
  return { success: true };
}
