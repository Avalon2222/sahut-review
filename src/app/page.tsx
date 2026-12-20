import { App } from "@/components/App";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  return <App initialLang={params.lang === "en" ? "en" : "id"} />;
}
