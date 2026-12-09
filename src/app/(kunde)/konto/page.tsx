import { pageActor } from "@/modules/auth/session";
import { getProfile } from "@/modules/companies/service";
import { ProfileView } from "../../_components/profile";

export default async function CustomerAccount() {
  const actor = await pageActor("customer");
  return <ProfileView profile={await getProfile(actor)} />;
}
