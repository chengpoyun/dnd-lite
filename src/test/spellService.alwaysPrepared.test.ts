import { describe, it, expect, vi } from "vitest";
import { setAlwaysPrepared } from "../../services/spellService";

const eq = vi.fn().mockResolvedValue({ error: null });
const update = vi.fn(() => ({ eq }));
vi.mock("../../lib/supabase", () => ({ supabase: { from: () => ({ update }) } }));

describe("setAlwaysPrepared", () => {
  // is_prepared 一併清掉：永遠準備的法術就不會被「已準備數量」查詢算進去，關掉後回到未準備
  it.each([true, false])("設為 %s 時同時清掉 is_prepared", async (value) => {
    await setAlwaysPrepared("cs-1", value);
    expect(update).toHaveBeenLastCalledWith({ is_always_prepared: value, is_prepared: false });
    expect(eq).toHaveBeenLastCalledWith("id", "cs-1");
  });
});
