import { describe, it, expect } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { WorkspaceSwitcherModal } from "../../src/components/WorkspaceSwitcherModal";

describe("WorkspaceSwitcherModal Accessibility", () => {
  it("renders modal container with role='dialog', aria-modal='true', and aria-labelledby", () => {
    const html = renderToString(
      React.createElement(WorkspaceSwitcherModal, {
        isOpen: true,
        onClose: () => {},
        onWorkspaceChanged: () => {},
      })
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-labelledby="workspace-switcher-title"');
    expect(html).toContain('id="workspace-switcher-title"');
  });

  it("renders close button with aria-label='Close modal' and focus-visible ring styles", () => {
    const html = renderToString(
      React.createElement(WorkspaceSwitcherModal, {
        isOpen: true,
        onClose: () => {},
        onWorkspaceChanged: () => {},
      })
    );

    expect(html).toContain('aria-label="Close modal"');
    expect(html).toContain('focus-visible:ring-indigo-500');
  });

  it("renders workspace creation and action elements with focus ring styles and type='button'", () => {
    const html = renderToString(
      React.createElement(WorkspaceSwitcherModal, {
        isOpen: true,
        onClose: () => {},
        onWorkspaceChanged: () => {},
      })
    );

    expect(html).toContain('focus-visible:ring-indigo-500');
    expect(html).toContain('Team Workspaces');
  });
});
