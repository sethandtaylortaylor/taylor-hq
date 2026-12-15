"use client";

import { createContext, useContext } from "react";

export const HeaderTools = createContext<React.ReactNode>(null);

export function HeaderToolsProvider({ tools, children }: { tools: React.ReactNode; children: React.ReactNode }) {
  return <HeaderTools.Provider value={tools}>{children}</HeaderTools.Provider>;
}

export function ScreenHeader({
  eyebrow,
  title,
  trailing,
}: {
  eyebrow?: string;
  title: string;
  trailing?: React.ReactNode;
}) {
  const tools = useContext(HeaderTools);
  return (
    <header className="screen-header">
      <div className="eyebrow-row">
        {eyebrow ? <p className="date-eyebrow">{eyebrow}</p> : <span />}
        <div className="title-tools">
          {trailing}
          {tools}
        </div>
      </div>
      <h1>{title}</h1>
    </header>
  );
}
