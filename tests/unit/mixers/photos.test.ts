// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
const upload = vi.fn(async () => ({ error: null }));
const remove = vi.fn(async () => ({ error: null }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ notFound: () => {} }));
vi.mock("@/lib/supabase/server", () => ({ createServerClient: async () => ({ rpc }) }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    storage: { from: () => ({ upload, remove, createSignedUrls: async () => ({ data: [] }) }) },
  }),
}));
vi.mock("@/lib/photos/process", () => ({
  PhotoError: class extends Error {},
  processPhoto: async () => ({
    data: Buffer.from("webp"),
    width: 1600,
    height: 1200,
    contentType: "image/webp",
  }),
}));

const MIXER = "00000000-0000-4000-8000-0000000000a1";
const picture = () => {
  const form = new FormData();
  form.set("photo", new File([new Uint8Array([1, 2, 3])], "rooftop.jpg", { type: "image/jpeg" }));
  return form;
};

describe("adding a mixer picture", () => {
  it("deletes the uploaded file again when the database refuses it (6 already)", async () => {
    const { addMixerPhotoAction } = await import("../../../src/lib/mixers/admin-actions");
    const app = (await import("../../../src/content/app.json")).default;
    rpc.mockImplementation(async (fn: string) =>
      fn === "admin_add_mixer_photo"
        ? { data: null, error: { code: "P0001" } }
        : { data: {}, error: null },
    );
    const r = await addMixerPhotoAction(MIXER, picture());
    expect(r.error).toBe(app.moderation.mixers.form.full);
    const [path] = upload.mock.calls[0] as unknown as [string];
    expect(path).toMatch(new RegExp(`^${MIXER}/[0-9a-f-]{36}\\.webp$`));
    expect(remove).toHaveBeenCalledWith([path]);
  });

  it("checks the caller is an admin before reading or storing anything", async () => {
    const { addMixerPhotoAction } = await import("../../../src/lib/mixers/admin-actions");
    upload.mockClear();
    rpc.mockImplementation(async () => ({ data: null, error: { code: "42501" } }));
    expect((await addMixerPhotoAction(MIXER, picture())).error).toBeTruthy();
    expect(upload).not.toHaveBeenCalled();
  });
});
