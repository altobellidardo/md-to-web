import { NavBar } from "@/components/layout/nav-bar";
import { SiteFooter } from "@/components/layout/site-footer";
import { PublishForm } from "@/components/home/publish-form";
import { DeploymentSuccess } from "@/components/home/deployment-success";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { cn } from "@/lib/utils";
import { getTranslations } from "next-intl/server";
import HomeClient from "@/components/home/home-client";

export default async function Home({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { locale } = await params;
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  return (
    <HomeClient initialUser={session?.user || null} />
  );
}
