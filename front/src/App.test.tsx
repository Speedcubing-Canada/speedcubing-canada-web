import { render, screen } from "@testing-library/react";
import App from "./App";

vi.mock("./helpers/useCurrentUser", () => ({
  useCurrentUser: () => ({
    user: { roles: ["GLOBAL_ADMIN"] },
    loading: false,
  }),
}));

vi.mock("./httpClient", () => ({
  default: {
    get: vi.fn().mockResolvedValue({ ok: true, data: { data: [] } }),
    post: vi.fn(),
  },
}));

// Fails when the lockfile holds two copies of react-router: react-admin then
// misses App's router and /admin renders blank. To fix, run
// `npm update react-router react-router-dom`, then check that
// `npm ls react-router` shows one version.
it("renders the admin dashboard at /admin", async () => {
  window.history.pushState({}, "", "/admin");
  render(<App />);

  // findByRole's default 1s wait is too short for the lazy AdminPage and
  // react-admin to load.
  expect(
    await screen.findByRole(
      "button",
      { name: "Recompute championships" },
      { timeout: 10000 },
    ),
  ).toBeInTheDocument();
});
