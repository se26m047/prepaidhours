import { beforeEach, describe, expect, it } from "vitest";
import { getCompany, getMyCompany, listCompanies, listLowBalance } from "@/modules/companies/service";
import { makeAdmin, makeCustomer, paidPackage, resetDb } from "../helpers";

beforeEach(resetDb);

describe("Guthaben in Firmenlisten (US-02, US-09)", () => {
  it("zählt bezahlte Pakete der jeweiligen Firma, nicht die anderer Firmen", async () => {
    const admin = await makeAdmin();
    const a = await makeCustomer("A GmbH");
    const b = await makeCustomer("B GmbH");
    await paidPackage(a.companyId, 300);
    await paidPackage(a.companyId, 60);
    await paidPackage(b.companyId, 90);

    const list = await listCompanies(admin);
    expect(list.map((c) => [c.name, c.balanceMinutes])).toEqual([["A GmbH", 360], ["B GmbH", 90]]);
    expect((await getCompany(admin, a.companyId)).balanceMinutes).toBe(360);
    expect((await getMyCompany(b)).balanceMinutes).toBe(90);
    expect((await listLowBalance(admin)).map((c) => c.name)).toEqual(["B GmbH"]);
  });
});
