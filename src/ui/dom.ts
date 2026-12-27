function addClassesToElement(element: HTMLElement, classNames: string): void {
  element.classList.add(...classNames.split(" "));
}

function setVisible(element: HTMLElement, visible: boolean): void {
  element.classList.toggle("display-none", !visible);
}

/** Finds an element that must exist, so a wrong id fails with a clear message. */
function getElement<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Element "${id}" not found`);
  return element as T;
}

export { addClassesToElement, getElement, setVisible };
