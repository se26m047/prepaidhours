import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCustomer, getCompany, listCompanies, resendInvite } from "@/modules/companies/service";
import { authCall, captureMails, tokenFrom } from "../api";
import { makeAdmin, resetDb } from "../helpers";

let mails: ReturnType<typeof captureMails>;
beforeEach(async () => {
  await resetDb();
  mails = captureMails();
});
afterEach(() => vi.restoreAllMocks());

const muster = { companyName: "Muster GmbH", name: "Maria Muster", email: "maria@example.test" };
/** Der Maildienst fällt aus, bis restore aufgerufen wird */
function outage() {
  vi.spyOn(console, "error").mockImplementation(() => {});
  mails.spy.mockImplementation(() => { throw new Error("Maildienst nicht erreichbar"); });
  return () => mails.spy.mockImplementation(() => {});
}

describe("Einladung kann nicht verschickt werden (US-05)", () => {
  it("der Admin erfährt es sofort, der Vermerk bleibt, bis eine Einladung klappt", async () => {
    const admin = await makeAdmin();
    const restore = outage();
    const c = await createCustomer(admin, muster);
    expect(c.inviteSent).toBe(false);
    expect((await listCompanies(admin))[0].inviteFailed).toBe(true);
    expect((await getCompany(admin, c.companyId)).contacts[0].inviteFailedAt).toBeInstanceOf(Date);
    expect(await resendInvite(admin, c.userId)).toEqual({ inviteSent: false });

    restore();
    expect(await resendInvite(admin, c.userId)).toEqual({ inviteSent: true });
    expect((await listCompanies(admin))[0].inviteFailed).toBe(false);
  });

  it("klappt der Versand, gibt es keinen Vermerk", async () => {
    const admin = await makeAdmin();
    const c = await createCustomer(admin, muster);
    expect(c.inviteSent).toBe(true);
    expect((await listCompanies(admin))[0].inviteFailed).toBe(false);
  });

  it("setzt der Kunde sein Passwort über „Passwort vergessen“, verschwindet der Vermerk", async () => {
    const admin = await makeAdmin();
    const restore = outage();
    await createCustomer(admin, muster);
    restore();
    mails.clear();
    await authCall("/request-password-reset", { email: muster.email });
    await vi.waitFor(() => expect(mails.all()).toHaveLength(1));
    await authCall("/reset-password", { token: tokenFrom(mails.all()[0].text), newPassword: "ein-neues-passwort" });
    expect((await listCompanies(admin))[0].inviteFailed).toBe(false);
  });
});
