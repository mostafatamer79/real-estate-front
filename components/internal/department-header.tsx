import type { ElementType } from "react";

export function DepartmentHeader({ title, description, icon: Icon }: {
  title: string;
  description: string;
  icon: ElementType;
}) {
  return (
    <header data-department-header>
      <div data-department-heading-icon><Icon aria-hidden="true" /></div>
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </header>
  );
}
