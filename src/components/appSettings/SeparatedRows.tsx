import { Children, Fragment, isValidElement, type ReactElement, type ReactNode } from "react";

export function SeparatedRows({
  children,
  divider,
}: {
  children: ReactNode;
  divider: ReactElement;
}) {
  if (isValidElement(children)) return children;
  return Children.toArray(children).map((row, index) => (
    <Fragment key={isValidElement(row) ? row.key : index}>
      {index > 0 ? divider : null}
      {row}
    </Fragment>
  ));
}
