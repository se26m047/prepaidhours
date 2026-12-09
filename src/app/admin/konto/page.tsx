import { pageActor } from "@/modules/auth/session";
import { getProfile } from "@/modules/companies/service";
import { ProfileView } from "../../_components/profile";

export default async function AdminAccount() {
  const actor = await pageActor("admin");
  return <ProfileView profile={await getProfile(actor)} />;
}
