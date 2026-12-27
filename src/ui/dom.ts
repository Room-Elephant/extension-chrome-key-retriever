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

function downloadFile(name: string, json: string): void {
  const link = document.createElement("a");
  link.download = name;
  // Unlike a blob, this still works when the popup closes before the file is saved.
  link.href = `data:application/json;charset=utf-8,${encodeURIComponent(json)}`;
  link.click();
}

export { addClassesToElement, downloadFile, getElement, setVisible };
