"use client";

import { useState } from "react";
import Link from "next/link";
import { NavBar } from "@/components/layout/nav-bar";
import { SiteFooter } from "@/components/layout/site-footer";
import { PublishForm } from "@/components/home/publish-form";
import { DeploymentSuccess } from "@/components/home/deployment-success";
import { usePublish } from "@/hooks/use-publish";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ArrowRight, Loader2, Lock } from "lucide-react";

export default function Home() {
  const [content, setContent] = useState("");
  const [isZenMode, setIsZenMode] = useState(false);
  const { publish, isPublishing, createdId, reset } = usePublish();
  const { user, loading } = useAuth();

  const handleReset = () => {
    reset();
    setContent("");
  };

  if (createdId) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center p-6 relative overflow-hidden bg-background">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 size-[500px] bg-primary/10 rounded-full blur-[120px] pointer-events-none"></div>
        <DeploymentSuccess createdId={createdId} onReset={handleReset} />
      </main>
    );
  }

  return (
    <main className={cn(
      "flex min-h-screen flex-col items-center pt-4 px-6 pb-6 lg:pt-8 lg:px-12 lg:pb-12 relative overflow-hidden bg-background transition-all duration-500",
      isZenMode && "p-0 lg:p-0"
    )}>
      {!isZenMode && (
        <>
          <div className="absolute top-0 right-0 size-[400px] bg-primary/5 rounded-full blur-[100px] pointer-events-none"></div>
          <div className="absolute bottom-0 left-0 size-[400px] bg-secondary/5 rounded-full blur-[100px] pointer-events-none"></div>
        </>
      )}

      <div className={cn(
        "z-10 w-full max-w-6xl flex flex-col gap-10",
        isZenMode && "max-w-none"
      )}>
        {!isZenMode && (
          <header className="flex flex-col sm:flex-row justify-between items-center gap-6 border-b border-white/5 pb-2 transition-all duration-700">
            <NavBar />
          </header>
        )}

        {loading ? (
          <div className="flex-1 flex items-center justify-center min-h-[60vh]">
            <Loader2 className="size-10 text-primary/40 animate-spin" />
          </div>
        ) : (
          <PublishForm 
            content={content} 
            setContent={setContent} 
            onPublish={() => publish(content)} 
            isPublishing={isPublishing} 
            isZenMode={isZenMode}
            toggleZenMode={() => setIsZenMode(!isZenMode)}
          />
        )}
      </div>

      {!isZenMode && <SiteFooter />}
    </main>
  );
}
