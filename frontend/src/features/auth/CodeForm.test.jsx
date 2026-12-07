import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import CodeForm from "./CodeForm";

const field = () => screen.getByLabelText("Code from your email");

describe("CodeForm", () => {
  it("keeps only digits from a pasted code and submits it", async () => {
    const onVerify = vi.fn().mockResolvedValue();
    render(<CodeForm intro="Sent" onVerify={onVerify} onResend={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Verify" })).toBeDisabled();
    fireEvent.change(field(), { target: { value: " 123 456 " } });
    fireEvent.click(screen.getByRole("button", { name: "Verify" }));
    await waitFor(() => expect(onVerify).toHaveBeenCalledWith("123456"));
  });

  it("explains a wrong or expired code", async () => {
    const onVerify = vi.fn().mockRejectedValue({ code: "otp_expired", message: "Token has expired or is invalid" });
    render(<CodeForm intro="Sent" onVerify={onVerify} onResend={vi.fn()} />);
    fireEvent.change(field(), { target: { value: "000000" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify" }));
    expect(await screen.findByText(/wrong or has expired/)).toBeInTheDocument();
  });

  it("resends only after the wait is over", async () => {
    const onResend = vi.fn().mockResolvedValue();
    const { unmount } = render(<CodeForm intro="Sent" onVerify={vi.fn()} onResend={onResend} />);
    expect(screen.queryByRole("button", { name: "send a new code" })).not.toBeInTheDocument();
    unmount();
    render(<CodeForm intro="Sent" initialWait={0} onVerify={vi.fn()} onResend={onResend} />);
    fireEvent.click(screen.getByRole("button", { name: "send a new code" }));
    expect(await screen.findByText(/New code sent/)).toBeInTheDocument();
    expect(onResend).toHaveBeenCalledOnce();
  });
});
