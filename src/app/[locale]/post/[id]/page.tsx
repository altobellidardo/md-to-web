import prisma from "@/lib/prisma";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { Post } from "@prisma/client";
import { NavBar } from "@/components/layout/nav-bar";
import { SiteFooter } from "@/components/layout/site-footer";
import { PostViewer } from "@/components/post/post-viewer";
import {setRequestLocale} from 'next-intl/server';
import {routing} from '@/i18n/routing';

export function generateStaticParams() {
  return routing.locales.map((locale) => ({locale}));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string, locale: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const post: Post | null = await prisma.post.findUnique({
    where: { id },
  });

  if (!post) {
    return {
      title: "Post Not Found",
    };
  }

  // Use explicit title or fallback to snippet
  const titleSnippet = post.content.split("\n")[0].replace(/[#*`]/g, "").trim().substring(0, 60) || "Narrative Post";
  const title = post.title || titleSnippet;

  return {
    title: `${title} | Md-to-Web`,
    description: post.content.substring(0, 160).replace(/[#*`]/g, "").trim() + "...",
    openGraph: {
      title,
      description: "A markdown narrative created with Md-to-Web.",
      type: "article",
    },
  };
}

export default async function PostPage({ 
  params 
}: { 
  params: Promise<{ id: string, locale: string }> 
}) {
  const { id, locale } = await params;
  setRequestLocale(locale);

  const post: Post | null = await prisma.post.findUnique({
    where: { id },
  });

  if (!post) {
    notFound();
  }

  return (
    <main className="flex min-h-screen flex-col items-center pt-4 px-6 pb-6 lg:pt-8 lg:px-12 lg:pb-12 relative overflow-hidden bg-background">
      {/* Dynamic Background Elements */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-[600px] bg-primary/5 blur-[120px] rounded-full pointer-events-none"></div>
      <div className="absolute bottom-0 right-0 size-[500px] bg-secondary/5 blur-[100px] rounded-full pointer-events-none"></div>
      
      <div className="z-10 w-full max-w-4xl flex flex-col gap-10">
        <NavBar />
        
        <PostViewer content={post.content} title={post.title || undefined} />

        <SiteFooter />
      </div>
    </main>
  );
}
