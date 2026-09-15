import { describe, it, expect, vi } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { TeamMembersModal } from "../../src/components/TeamMembersModal";

describe("TeamMembersModal Accessibility", () => {
  it("renders modal container with role='dialog', aria-modal='true', and aria-labelledby", () => {
    const html = renderToString(
      React.createElement(TeamMembersModal, {
        isOpen: true,
        onClose: () => {},
      })
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-labelledby="team-members-modal-title"');
    expect(html).toContain('id="team-members-modal-title"');
  });

  it("renders close button with aria-label='Close modal' and focus-visible ring styles", () => {
    const html = renderToString(
      React.createElement(TeamMembersModal, {
        isOpen: true,
        onClose: () => {},
      })
    );

    expect(html).toContain('aria-label="Close modal"');
    expect(html).toContain('focus-visible:ring-indigo-500');
  });

  it("renders form inputs, selects, and action buttons with focus-visible ring styles", () => {
    const html = renderToString(
      React.createElement(TeamMembersModal, {
        isOpen: true,
        onClose: () => {},
      })
    );

    expect(html).toContain('focus-visible:ring-indigo-500');
    expect(html).toContain('aria-label="Team member email address"');
    expect(html).toContain('aria-label="Select member role"');
  });
});
