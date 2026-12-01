/**
 * @jest-environment node
 */
import { makeSupabaseMock } from "../../test-utils/supabase-mock"

jest.mock("../../lib/server/server-chat-helpers", () => ({
  getServerProfile: jest.fn(),
  checkApiKey: jest.fn()
}))
jest.mock("@supabase/supabase-js", () => ({ createClient: jest.fn() }))

import { POST as getPost } from "../../app/api/username/get/route"
import { getServerProfile } from "../../lib/server/server-chat-helpers"
import { createClient } from "@supabase/supabase-js"

const mockProfile = getServerProfile as jest.Mock
const mockCreateClient = createClient as jest.Mock

const req = (body: unknown) =>
  new Request("http://localhost/api/username/get", {
    method: "POST",
    body: JSON.stringify(body)
  })

beforeEach(() => {
  const db = makeSupabaseMock({
    profiles: [{ user_id: "u1", username: "alice" }]
  })
  mockCreateClient.mockReturnValue(db.client)
})
afterEach(() => jest.clearAllMocks())

describe("POST /api/username/get is self-only", () => {
  it("returns 401 without a session and creates no DB client", async () => {
    mockProfile.mockRejectedValue(new Error("User not found"))
    const res = await getPost(req({ userId: "u1" }))
    expect(res.status).toBe(401)
    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it("returns 403 when asking for another user's username", async () => {
    mockProfile.mockResolvedValue({ user_id: "u2" })
    const res = await getPost(req({ userId: "u1" }))
    expect(res.status).toBe(403)
    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it("returns 403 when userId is missing", async () => {
    mockProfile.mockResolvedValue({ user_id: "u1" })
    const res = await getPost(req({}))
    expect(res.status).toBe(403)
    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it("returns 200 for the session user's own id", async () => {
    mockProfile.mockResolvedValue({ user_id: "u1" })
    const res = await getPost(req({ userId: "u1" }))
    expect(res.status).toBe(200)
    expect((await res.json()).username).toBe("alice")
  })
})
