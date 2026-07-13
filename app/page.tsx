import { getChatGPTUser } from "./chatgpt-auth";
import { IdeaLinkApp } from "./IdeaLinkApp";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await getChatGPTUser();
  return <IdeaLinkApp signedIn={Boolean(user)} />;
}
