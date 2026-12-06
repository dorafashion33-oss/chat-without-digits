import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AppErrorBoundary from "@/components/AppErrorBoundary";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("AppErrorBoundary", () => {
  it("shows a recovery screen instead of leaving a blank app after a render failure", () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    const BrokenScreen = () => {
      throw new Error("test render failure");
    };

    render(
      <AppErrorBoundary>
        <BrokenScreen />
      </AppErrorBoundary>,
    );

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Buzz abhi load nahi ho paya" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Dobara kholen" })).toBeInTheDocument();
    expect(errorLog).toHaveBeenCalledWith("Buzz UI failed to render. Use the recovery screen to reload the app.");
  });
});