function addClassesToElement(element: HTMLElement, classNames: string): void {
  const classes: string[] = classNames.split(" ");
  classes.forEach((elementClass: string) => element.classList.add(elementClass));
}

/** Finds an element that must exist, so a wrong id fails with a clear message. */
function getElement<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Element "${id}" not found`);
  return element as T;
}

export { addClassesToElement, getElement };
